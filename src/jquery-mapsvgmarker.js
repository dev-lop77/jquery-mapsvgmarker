/**
 * jquery-mapsvgmarker v1.2.1
 * Interactive SVG marker editor overlay for static images
 * (c) 2026 — MIT License
 */
;(function($, window, document, undefined) {
  'use strict';

  var pluginName = 'mapSvgMarker';

  // ─── Defaults ───────────────────────────────────────────────
  var defaults = {
    imageSrc: null,
    defaultMarker: {
      shape: 'pin',           // 'circle' | 'square' | 'pin' | '<svg>…</svg>'
      size: 24,
      color: '#e74c3c'
    },
    fields: [],
    load: null,
    save: null,
    zoomEnabled: true,
    zoomMin: 0.5,
    zoomMax: 5,
    zoomStep: 0.25,
    zoomControls: true,
    panEnabled: true,
    draggable: true,
    dragThreshold: 5,
    filterKey: null,
    onMarkerClick: null,
    onModalOpen: null,
    onModalClose: null,
    onSave: null,
    onDelete: null
  };

  // ─── Helpers ────────────────────────────────────────────────
  var idCounter = 0;
  function uid() { return 'msm-' + (++idCounter) + '-' + Math.random().toString(36).substr(2, 6); }

  // ─── Constructor ────────────────────────────────────────────
  function MapSvgMarker(element, options) {
    this.el = element;
    this.$el = $(element);
    this.opts = $.extend(true, {}, defaults, options);
    this.markers = [];
    this.zoom = 1;
    this.panX = 0;
    this.panY = 0;
    this._isPanning = false;
    this._panStart = null;
    this._imgW = 0;
    this._imgH = 0;
    this._activeFilter = null;
    this._activeFilterValue = null;
    this._isDragging = false;
    this._wasDragging = false;
    this._dragMarkerId = null;
    this._dragStartScreen = null;
    this._dragOffset = null;
    this._init();
  }

  $.extend(MapSvgMarker.prototype, {

    // ─── Init ───────────────────────────────────────────────
    _init: function() {
      this.$el.addClass('msm-container');
      this._buildViewport();
      this._loadImage();
    },

    _buildViewport: function() {
      this.$viewport = $('<div class="msm-viewport"></div>');
      this.$el.append(this.$viewport);

      if (this.opts.zoomControls && this.opts.zoomEnabled) {
        this._buildZoomControls();
      }
    },

    _loadImage: function() {
      var self = this;
      var src = this.opts.imageSrc;

      // check for existing <img> child
      if (!src) {
        var $existing = this.$el.find('img').first();
        if ($existing.length) {
          src = $existing.attr('src');
          $existing.remove();
        }
      }

      if (!src) {
        console.error('[mapSvgMarker] No imageSrc provided and no <img> found.');
        return;
      }

      this.$img = $('<img class="msm-image" />').attr('src', src);
      this.$viewport.append(this.$img);

      // wait for image load to get natural dimensions
      var img = new Image();
      img.onload = function() {
        self._imgW = img.naturalWidth;
        self._imgH = img.naturalHeight;
        self._buildSvgOverlay();
        self._buildFilterBar();
        self._buildModal();
        self._bindEvents();
        self._loadMarkers();
      };
      img.onerror = function() {
        console.error('[mapSvgMarker] Failed to load image:', src);
      };
      img.src = src;
    },

    // ─── SVG Overlay ────────────────────────────────────────
    _buildSvgOverlay: function() {
      var ns = 'http://www.w3.org/2000/svg';
      var svg = document.createElementNS(ns, 'svg');
      svg.setAttribute('class', 'msm-svg');
      svg.setAttribute('viewBox', '0 0 ' + this._imgW + ' ' + this._imgH);
      svg.setAttribute('preserveAspectRatio', 'xMinYMin meet');
      this.svg = svg;
      this.$svg = $(svg);
      this.$viewport.append(svg);
    },

    // ─── Coordinate Transforms ──────────────────────────────
    _imageToScreen: function(ix, iy) {
      var rect = this.svg.getBoundingClientRect();
      var sx = (ix / this._imgW) * rect.width + rect.left;
      var sy = (iy / this._imgH) * rect.height + rect.top;
      return { x: sx, y: sy };
    },

    _screenToImage: function(sx, sy) {
      var rect = this.svg.getBoundingClientRect();
      var ix = ((sx - rect.left) / rect.width) * this._imgW;
      var iy = ((sy - rect.top) / rect.height) * this._imgH;
      return { x: ix, y: iy };
    },

    // ─── Marker Shapes ─────────────────────────────────────
    _createMarkerEl: function(marker) {
      var ns = 'http://www.w3.org/2000/svg';
      var g = document.createElementNS(ns, 'g');
      g.setAttribute('class', 'msm-marker');
      g.setAttribute('data-id', marker.id);
      g.setAttribute('transform', 'translate(' + marker.x + ',' + marker.y + ')');

      var dm = this.opts.defaultMarker;
      var size = marker.size || dm.size;
      var half = size / 2;
      var color = marker.color || dm.color;
      var shape = marker.shape || dm.shape;

      if (shape === 'circle') {
        var c = document.createElementNS(ns, 'circle');
        c.setAttribute('cx', 0);
        c.setAttribute('cy', 0);
        c.setAttribute('r', half);
        c.setAttribute('fill', color);
        c.setAttribute('class', 'msm-marker-shape');
        g.appendChild(c);
      } else if (shape === 'square') {
        var r = document.createElementNS(ns, 'rect');
        r.setAttribute('x', -half);
        r.setAttribute('y', -half);
        r.setAttribute('width', size);
        r.setAttribute('height', size);
        r.setAttribute('fill', color);
        r.setAttribute('class', 'msm-marker-shape');
        g.appendChild(r);
      } else if (shape === 'pin') {
        var p = document.createElementNS(ns, 'path');
        // Pin/drop shape centered at tip
        var s = size / 24; // scale factor based on 24px reference
        p.setAttribute('d',
          'M0,0 ' +
          'C' + (-2*s) + ',' + (-6*s) + ' ' + (-10*s) + ',' + (-12*s) + ' ' + (-10*s) + ',' + (-18*s) + ' ' +
          'A' + (10*s) + ',' + (10*s) + ' 0 1,1 ' + (10*s) + ',' + (-18*s) + ' ' +
          'C' + (10*s) + ',' + (-12*s) + ' ' + (2*s) + ',' + (-6*s) + ' 0,0 Z'
        );
        p.setAttribute('fill', color);
        p.setAttribute('class', 'msm-marker-shape');
        g.appendChild(p);
        // inner dot
        var dot = document.createElementNS(ns, 'circle');
        dot.setAttribute('cx', 0);
        dot.setAttribute('cy', -18 * s);
        dot.setAttribute('r', 4 * s);
        dot.setAttribute('fill', '#fff');
        g.appendChild(dot);
      } else if (shape.indexOf('<') === 0) {
        // custom SVG template
        var tmp = document.createElementNS(ns, 'g');
        tmp.innerHTML = shape;
        while (tmp.firstChild) g.appendChild(tmp.firstChild);
      }

      // Counter-scale so markers keep constant visual size
      this._applyCounterScale(g);

      return g;
    },

    _applyCounterScale: function(g) {
      var current = g.getAttribute('transform') || '';
      // Remove any existing scale from counter-scaling
      current = current.replace(/\s*scale\([^)]+\)/, '');
      g.setAttribute('transform', current + ' scale(' + (1 / this.zoom) + ')');
    },

    // ─── Render Markers ─────────────────────────────────────
    _renderMarkers: function() {
      // clear existing
      $(this.svg).find('.msm-marker').remove();

      var self = this;
      $.each(this.markers, function(i, m) {
        if (self._activeFilter && m.data && m.data[self._activeFilter] !== self._activeFilterValue) {
          return; // skip filtered-out markers
        }
        var el = self._createMarkerEl(m);
        self.svg.appendChild(el);
      });
    },

    // ─── Filter Bar ─────────────────────────────────────────
    _buildFilterBar: function() {
      if (!this.opts.filterKey) return;

      var self = this;
      this.$filterBar = $('<div class="msm-filter-bar"></div>');

      // "All" button
      var $all = $('<button class="msm-filter-btn msm-filter-active" data-value="">All</button>');
      this.$filterBar.append($all);

      // collect unique values from fields config
      var field = null;
      $.each(this.opts.fields, function(i, f) {
        if (f.key === self.opts.filterKey) { field = f; return false; }
      });

      if (field && field.options) {
        $.each(field.options, function(i, opt) {
          var $btn = $('<button class="msm-filter-btn"></button>')
            .attr('data-value', opt).text(opt);
          self.$filterBar.append($btn);
        });
      }

      this.$el.append(this.$filterBar);
    },

    // ─── Modal ──────────────────────────────────────────────
    _buildModal: function() {
      var self = this;
      this.$modal = $('<div class="msm-modal-overlay" style="display:none;"></div>');
      var $card = $('<div class="msm-modal-card"></div>');
      var $title = $('<h3 class="msm-modal-title">Marker</h3>');
      var $form = $('<form class="msm-modal-form"></form>');

      // build fields
      $.each(this.opts.fields, function(i, f) {
        var $group = $('<div class="msm-field-group"></div>');
        var $label = $('<label class="msm-field-label"></label>').text(f.label).attr('for', 'msm-f-' + f.key);
        var $input;

        if (f.type === 'textarea') {
          $input = $('<textarea class="msm-field-input"></textarea>');
        } else if (f.type === 'select') {
          $input = $('<select class="msm-field-input"></select>');
          $input.append('<option value="">— select —</option>');
          if (f.options) {
            $.each(f.options, function(j, opt) {
              $input.append($('<option></option>').val(opt).text(opt));
            });
          }
        } else {
          $input = $('<input class="msm-field-input" type="' + (f.type || 'text') + '" />');
        }
        $input.attr({ id: 'msm-f-' + f.key, name: f.key });

        $group.append($label, $input);
        $form.append($group);
      });

      var $actions = $('<div class="msm-modal-actions"></div>');
      var $save = $('<button type="submit" class="msm-btn msm-btn-save">Save</button>');
      var $delete = $('<button type="button" class="msm-btn msm-btn-delete" style="display:none;">Delete</button>');
      var $cancel = $('<button type="button" class="msm-btn msm-btn-cancel">Cancel</button>');
      $actions.append($save, $delete, $cancel);
      $form.append($actions);

      $card.append($title, $form);
      this.$modal.append($card);
      this.$el.append(this.$modal);

      // store references
      this._$modalTitle = $title;
      this._$modalForm = $form;
      this._$modalDelete = $delete;
      this._editingId = null;
      this._pendingCoords = null;
    },

    _openModal: function(markerOrCoords) {
      var self = this;
      var isEdit = markerOrCoords.id !== undefined;

      if (isEdit) {
        this._editingId = markerOrCoords.id;
        this._$modalTitle.text('Edit Marker');
        this._$modalDelete.show();
        // fill fields
        $.each(this.opts.fields, function(i, f) {
          var val = (markerOrCoords.data && markerOrCoords.data[f.key]) || '';
          self._$modalForm.find('[name="' + f.key + '"]').val(val);
        });
      } else {
        this._editingId = null;
        this._pendingCoords = markerOrCoords;
        this._$modalTitle.text('New Marker');
        this._$modalDelete.hide();
        this._$modalForm[0].reset();
      }

      this.$modal.fadeIn(150);
      this._trigger('modalOpen', { markerId: this._editingId });
      if (this.opts.onModalOpen) this.opts.onModalOpen.call(this, this._editingId);
    },

    _closeModal: function() {
      this.$modal.fadeOut(100);
      this._editingId = null;
      this._pendingCoords = null;
      this._trigger('modalClose');
      if (this.opts.onModalClose) this.opts.onModalClose.call(this);
    },

    _saveModal: function() {
      var self = this;
      var data = {};
      $.each(this.opts.fields, function(i, f) {
        data[f.key] = self._$modalForm.find('[name="' + f.key + '"]').val();
      });

      if (this._editingId) {
        // update existing
        var marker = this._findMarker(this._editingId);
        if (marker) {
          marker.data = $.extend(marker.data || {}, data);
        }
      } else {
        // create new
        var m = {
          id: uid(),
          x: this._pendingCoords.x,
          y: this._pendingCoords.y,
          data: data
        };
        this.markers.push(m);
      }

      this._renderMarkers();
      this._persist();
      this._trigger('markerSave', { markers: this.markers });
      if (this.opts.onSave) this.opts.onSave.call(this, this.markers);
      this._closeModal();
    },

    _deleteMarker: function(id) {
      this.markers = $.grep(this.markers, function(m) { return m.id !== id; });
      this._renderMarkers();
      this._persist();
      this._trigger('markerDelete', { id: id });
      if (this.opts.onDelete) this.opts.onDelete.call(this, id);
      this._closeModal();
    },

    // ─── Zoom & Pan ─────────────────────────────────────────
    _buildZoomControls: function() {
      var self = this;
      this.$zoomControls = $('<div class="msm-zoom-controls"></div>');
      var $zIn  = $('<button class="msm-zoom-btn msm-zoom-in" type="button">+</button>');
      var $zOut = $('<button class="msm-zoom-btn msm-zoom-out" type="button">&minus;</button>');
      var $zReset = $('<button class="msm-zoom-btn msm-zoom-reset" type="button">&#8634;</button>');
      this.$zoomControls.append($zIn, $zOut, $zReset);
      this.$el.append(this.$zoomControls);
    },

    _setZoom: function(z) {
      z = Math.max(this.opts.zoomMin, Math.min(this.opts.zoomMax, z));
      this.zoom = z;
      this._applyTransform();
      this._updateCounterScales();
      this._trigger('viewChange', { zoom: z, panX: this.panX, panY: this.panY });
    },

    _applyTransform: function() {
      this.$viewport.css('transform',
        'scale(' + this.zoom + ') translate(' + this.panX + 'px,' + this.panY + 'px)'
      );
      this.$viewport.css('transform-origin', '0 0');
    },

    _updateCounterScales: function() {
      var self = this;
      $(this.svg).find('.msm-marker').each(function() {
        self._applyCounterScale(this);
      });
    },

    // ─── Events ─────────────────────────────────────────────
    _bindEvents: function() {
      var self = this;

      // Click on SVG → new marker
      this.$svg.on('click.mapSvgMarker', function(e) {
        if (self._wasPanning) { self._wasPanning = false; return; }
        if (self._wasDragging) { self._wasDragging = false; return; }
        // ignore if clicked on a marker
        if ($(e.target).closest('.msm-marker').length) return;

        var coords = self._screenToImage(e.clientX, e.clientY);
        self._openModal(coords);
      });

      // Click on marker → edit (suppressed if drag just happened)
      this.$svg.on('click.mapSvgMarker', '.msm-marker', function(e) {
        e.stopPropagation();
        if (self._wasPanning) { self._wasPanning = false; return; }
        if (self._wasDragging) { self._wasDragging = false; return; }
        var id = $(this).attr('data-id');
        var marker = self._findMarker(id);
        if (marker) {
          self._trigger('markerClick', { marker: marker });
          if (self.opts.onMarkerClick) self.opts.onMarkerClick.call(self, marker);
          self._openModal(marker);
        }
      });

      // Modal form submit
      this._$modalForm.on('submit.mapSvgMarker', function(e) {
        e.preventDefault();
        self._saveModal();
      });

      // Modal delete
      this._$modalDelete.on('click.mapSvgMarker', function() {
        if (self._editingId) self._deleteMarker(self._editingId);
      });

      // Modal cancel / overlay click
      this.$modal.on('click.mapSvgMarker', '.msm-btn-cancel', function() {
        self._closeModal();
      });
      this.$modal.on('click.mapSvgMarker', function(e) {
        if ($(e.target).is('.msm-modal-overlay')) self._closeModal();
      });

      // Zoom via mousewheel
      if (this.opts.zoomEnabled) {
        this.$el.on('wheel.mapSvgMarker', function(e) {
          e.preventDefault();
          var delta = e.originalEvent.deltaY < 0 ? self.opts.zoomStep : -self.opts.zoomStep;
          self._setZoom(self.zoom + delta);
        });
      }

      // Zoom buttons
      if (this.$zoomControls) {
        this.$zoomControls.on('click.mapSvgMarker', '.msm-zoom-in', function() {
          self._setZoom(self.zoom + self.opts.zoomStep);
        });
        this.$zoomControls.on('click.mapSvgMarker', '.msm-zoom-out', function() {
          self._setZoom(self.zoom - self.opts.zoomStep);
        });
        this.$zoomControls.on('click.mapSvgMarker', '.msm-zoom-reset', function() {
          self.resetView();
        });
      }

      // Marker drag-to-move (mouse)
      if (this.opts.draggable) {
        this.$svg.on('mousedown.mapSvgMarker', '.msm-marker', function(e) {
          if (e.which !== 1) return;
          e.stopPropagation();
          e.preventDefault();
          var id = $(this).attr('data-id');
          self._dragMarkerId = id;
          self._isDragging = false;
          self._wasDragging = false;
          self._dragStartScreen = { x: e.clientX, y: e.clientY };
          var marker = self._findMarker(id);
          var grabPos = self._screenToImage(e.clientX, e.clientY);
          self._dragOffset = { x: grabPos.x - marker.x, y: grabPos.y - marker.y };
        });

        this.$svg.on('touchstart.mapSvgMarker', '.msm-marker', function(e) {
          var t = e.originalEvent.touches[0];
          var id = $(this).attr('data-id');
          self._dragMarkerId = id;
          self._isDragging = false;
          self._wasDragging = false;
          self._dragStartScreen = { x: t.clientX, y: t.clientY };
          var marker = self._findMarker(id);
          var grabPos = self._screenToImage(t.clientX, t.clientY);
          self._dragOffset = { x: grabPos.x - marker.x, y: grabPos.y - marker.y };
        });

        $(document).on('mousemove.mapSvgMarkerDrag', function(e) {
          if (!self._dragMarkerId) return;
          var dx = e.clientX - self._dragStartScreen.x;
          var dy = e.clientY - self._dragStartScreen.y;
          if (!self._isDragging) {
            if (Math.sqrt(dx * dx + dy * dy) < self.opts.dragThreshold) return;
            self._isDragging = true;
            self.$el.addClass('msm-dragging');
          }
          var coords = self._screenToImage(e.clientX, e.clientY);
          self._moveDragMarker(coords.x, coords.y);
        });

        $(document).on('touchmove.mapSvgMarkerDrag', function(e) {
          if (!self._dragMarkerId) return;
          var t = e.originalEvent.touches[0];
          var dx = t.clientX - self._dragStartScreen.x;
          var dy = t.clientY - self._dragStartScreen.y;
          if (!self._isDragging) {
            if (Math.sqrt(dx * dx + dy * dy) < self.opts.dragThreshold) return;
            self._isDragging = true;
            self.$el.addClass('msm-dragging');
          }
          e.preventDefault();
          var coords = self._screenToImage(t.clientX, t.clientY);
          self._moveDragMarker(coords.x, coords.y);
        });

        $(document).on('mouseup.mapSvgMarkerDrag', function() {
          if (!self._dragMarkerId) return;
          if (self._isDragging) {
            self._wasDragging = true;
            self._persistDragMarker();
            self.$el.removeClass('msm-dragging');
          }
          self._isDragging = false;
          self._dragMarkerId = null;
          self._dragStartScreen = null;
        });

        $(document).on('touchend.mapSvgMarkerDrag touchcancel.mapSvgMarkerDrag', function() {
          if (!self._dragMarkerId) return;
          if (self._isDragging) {
            self._wasDragging = true;
            self._persistDragMarker();
            self.$el.removeClass('msm-dragging');
          }
          self._isDragging = false;
          self._dragMarkerId = null;
          self._dragStartScreen = null;
        });
      }

      // Pan via drag
      if (this.opts.panEnabled) {
        this.$el.on('mousedown.mapSvgMarker', function(e) {
          // only left button, not on modal/controls
          if (e.which !== 1) return;
          if ($(e.target).closest('.msm-modal-overlay, .msm-zoom-controls, .msm-filter-bar').length) return;
          // skip if dragging a marker
          if (self._dragMarkerId) return;
          self._isPanning = true;
          self._wasPanning = false;
          self._panStart = { x: e.clientX - self.panX * self.zoom, y: e.clientY - self.panY * self.zoom };
          self.$el.addClass('msm-panning');
          e.preventDefault();
        });
        $(document).on('mousemove.mapSvgMarker', function(e) {
          if (!self._isPanning) return;
          self._wasPanning = true;
          self.panX = (e.clientX - self._panStart.x) / self.zoom;
          self.panY = (e.clientY - self._panStart.y) / self.zoom;
          self._applyTransform();
        });
        $(document).on('mouseup.mapSvgMarker', function() {
          if (self._isPanning) {
            self._isPanning = false;
            self.$el.removeClass('msm-panning');
          }
        });
      }

      // Filter bar
      if (this.$filterBar) {
        this.$filterBar.on('click.mapSvgMarker', '.msm-filter-btn', function() {
          self.$filterBar.find('.msm-filter-btn').removeClass('msm-filter-active');
          $(this).addClass('msm-filter-active');
          var val = $(this).attr('data-value');
          if (val) {
            self.setFilter(self.opts.filterKey, val);
          } else {
            self.clearFilter();
          }
        });
      }

      // Responsive: re-render on window resize
      $(window).on('resize.mapSvgMarker', function() {
        // markers stay positioned via SVG viewBox, no action needed
      });
    },

    // ─── Marker Drag Helpers ─────────────────────────────
    _moveDragMarker: function(x, y) {
      var el = this.svg.querySelector('.msm-marker[data-id="' + this._dragMarkerId + '"]');
      if (!el) return;
      var ox = x - this._dragOffset.x;
      var oy = y - this._dragOffset.y;
      var current = el.getAttribute('transform') || '';
      current = current.replace(/translate\([^)]+\)/, 'translate(' + ox + ',' + oy + ')');
      el.setAttribute('transform', current);
    },

    _persistDragMarker: function() {
      var el = this.svg.querySelector('.msm-marker[data-id="' + this._dragMarkerId + '"]');
      if (!el) return;
      var match = el.getAttribute('transform').match(/translate\(([^,]+),([^)]+)\)/);
      if (!match) return;
      var marker = this._findMarker(this._dragMarkerId);
      if (!marker) return;
      marker.x = parseFloat(match[1]);
      marker.y = parseFloat(match[2]);
      this._persist();
      this._trigger('markerDrag', { marker: marker });
    },

    // ─── Persistence ────────────────────────────────────────
    _loadMarkers: function() {
      var self = this;
      if (typeof this.opts.load === 'function') {
        var result = this.opts.load();
        if (result && typeof result.then === 'function') {
          result.then(function(data) {
            self._setMarkers(data);
          });
        } else {
          this._setMarkers(result);
        }
      } else {
        this._renderMarkers();
      }
    },

    _setMarkers: function(data) {
      var arr = data || [];
      for (var i = 0; i < arr.length; i++) {
        if (!arr[i].id) arr[i].id = uid();
      }
      this.markers = arr;
      this._renderMarkers();
    },

    _persist: function() {
      if (typeof this.opts.save === 'function') {
        this.opts.save(this.getMarkers());
      }
    },

    // ─── Utility ────────────────────────────────────────────
    _findMarker: function(id) {
      var found = null;
      $.each(this.markers, function(i, m) {
        if (m.id === id) { found = m; return false; }
      });
      return found;
    },

    _trigger: function(eventName, data) {
      this.$el.trigger(eventName + '.mapSvgMarker', data || {});
    },

    // ─── Public API ─────────────────────────────────────────
    getMarkers: function() {
      return $.extend(true, [], this.markers);
    },

    getMarker: function(id) {
      var m = this._findMarker(id);
      return m ? $.extend(true, {}, m) : null;
    },

    addMarker: function(data) {
      var m = {
        id: data.id || uid(),
        x: data.x,
        y: data.y,
        data: data.data || {},
        color: data.color,
        shape: data.shape,
        size: data.size
      };
      this.markers.push(m);
      this._renderMarkers();
      this._persist();
      return m.id;
    },

    updateMarker: function(id, data) {
      var marker = this._findMarker(id);
      if (!marker) return false;
      if (data.x !== undefined) marker.x = data.x;
      if (data.y !== undefined) marker.y = data.y;
      if (data.data) marker.data = $.extend(marker.data || {}, data.data);
      if (data.color) marker.color = data.color;
      if (data.shape) marker.shape = data.shape;
      if (data.size !== undefined) marker.size = data.size;
      this._renderMarkers();
      this._persist();
      return true;
    },

    removeMarker: function(id) {
      var len = this.markers.length;
      this.markers = $.grep(this.markers, function(m) { return m.id !== id; });
      if (this.markers.length < len) {
        this._renderMarkers();
        this._persist();
        return true;
      }
      return false;
    },

    loadMarkers: function(data) {
      this._setMarkers(data);
      this._persist();
    },

    setFilter: function(key, value) {
      this._activeFilter = key;
      this._activeFilterValue = value;
      this._renderMarkers();
    },

    clearFilter: function() {
      this._activeFilter = null;
      this._activeFilterValue = null;
      this._renderMarkers();
    },

    zoomTo: function(level) {
      this._setZoom(level);
    },

    resetView: function() {
      this.zoom = 1;
      this.panX = 0;
      this.panY = 0;
      this._applyTransform();
      this._updateCounterScales();
      this._trigger('viewChange', { zoom: 1, panX: 0, panY: 0 });
    },

    refresh: function() {
      this._renderMarkers();
    },

    destroy: function() {
      this.$el.off('.mapSvgMarker');
      $(document).off('.mapSvgMarker');
      $(document).off('.mapSvgMarkerDrag');
      $(window).off('.mapSvgMarker');
      this.$el.removeClass('msm-container');
      this.$el.empty();
      this.$el.removeData('plugin_' + pluginName);
    }
  });

  // ─── jQuery Plugin Bridge ───────────────────────────────
  $.fn[pluginName] = function(optionsOrMethod) {
    var args = Array.prototype.slice.call(arguments, 1);
    var returnVal;

    this.each(function() {
      var instance = $.data(this, 'plugin_' + pluginName);

      if (typeof optionsOrMethod === 'string') {
        // method call
        if (instance && typeof instance[optionsOrMethod] === 'function' && optionsOrMethod.charAt(0) !== '_') {
          var result = instance[optionsOrMethod].apply(instance, args);
          if (result !== undefined) {
            returnVal = result;
            return false; // break $.each
          }
        }
      } else {
        // init
        if (!instance) {
          $.data(this, 'plugin_' + pluginName, new MapSvgMarker(this, optionsOrMethod));
        }
      }
    });

    return returnVal !== undefined ? returnVal : this;
  };

  // Expose constructor
  window.MapSvgMarker = MapSvgMarker;

})(jQuery, window, document);

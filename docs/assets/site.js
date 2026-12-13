/* Shared UI runtime for 《无声之潮 · The Silent Tide》 (`silent-tide`) GitHub Pages documentation site
   Zero external CDN dependencies — supports Lightbox, Scroll-Spy TOC, and Category Filter */
(function () {
  'use strict';

  var lightbox, lightboxImg, lightboxCap;

  function openLightbox(src, caption) {
    if (!lightbox || !src) return;
    lightboxImg.src = src;
    lightboxCap.textContent = caption || '';
    lightbox.classList.add('open');
  }

  function closeLightbox() {
    if (!lightbox) return;
    lightbox.classList.remove('open');
  }

  function initLightbox() {
    lightbox = document.getElementById('lightbox');
    lightboxImg = document.getElementById('lightbox-img');
    lightboxCap = document.getElementById('lightbox-cap');
    var closeBtn = document.getElementById('lightbox-close');
    if (closeBtn) closeBtn.addEventListener('click', closeLightbox);
    if (lightbox) {
      lightbox.addEventListener('click', function (ev) {
        if (ev.target === lightbox) closeLightbox();
      });
    }
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') closeLightbox();
    });

    var zoomables = document.querySelectorAll('[data-zoom-src]');
    for (var i = 0; i < zoomables.length; i++) {
      (function (node) {
        node.addEventListener('click', function () {
          openLightbox(node.getAttribute('data-zoom-src'), node.getAttribute('data-zoom-cap'));
        });
      })(zoomables[i]);
    }
  }

  function initScrollSpy() {
    var links = document.querySelectorAll('.toc a');
    var sections = document.querySelectorAll('section.chapter');
    if (!links.length || !sections.length) return;

    function updateActive() {
      var y = window.scrollY + 135;
      var currentId = sections[0].id;
      for (var i = 0; i < sections.length; i++) {
        if (sections[i].offsetTop <= y) currentId = sections[i].id;
      }
      for (var j = 0; j < links.length; j++) {
        var href = links[j].getAttribute('href');
        links[j].classList.toggle('active', href === '#' + currentId);
      }
    }

    window.addEventListener('scroll', updateActive, { passive: true });
    updateActive();
  }

  function initFilters() {
    var bars = document.querySelectorAll('[data-filter-bar]');
    for (var i = 0; i < bars.length; i++) {
      (function (bar) {
        var targetId = bar.getAttribute('data-filter-bar');
        var container = document.getElementById(targetId);
        if (!container) return;
        var buttons = bar.querySelectorAll('[data-filter]');
        var items = container.querySelectorAll('[data-category]');
        var counter = document.getElementById(targetId + '-count');

        function apply(cat) {
          var visible = 0;
          for (var j = 0; j < buttons.length; j++) {
            buttons[j].classList.toggle('active', buttons[j].getAttribute('data-filter') === cat);
          }
          for (var k = 0; k < items.length; k++) {
            var itemCat = items[k].getAttribute('data-category');
            var show = cat === 'all' || itemCat === cat;
            items[k].classList.toggle('is-hidden', !show);
            if (show) visible++;
          }
          if (counter) counter.textContent = String(visible);
        }

        for (var b = 0; b < buttons.length; b++) {
          (function (btn) {
            btn.addEventListener('click', function () {
              apply(btn.getAttribute('data-filter'));
            });
          })(buttons[b]);
        }
        apply('all');
      })(bars[i]);
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    initLightbox();
    initScrollSpy();
    initFilters();
  });

  window.FishDocs = {
    openLightbox: openLightbox,
    closeLightbox: closeLightbox
  };
})();

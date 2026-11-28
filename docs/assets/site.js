/* Shared UI runtime for Vein Breaker static GitHub Pages documentation site */
(function () {
  'use strict';

  var lightbox, lightboxImg, lightboxCap;

  function el(tag, className, html) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (html !== undefined) node.innerHTML = html;
    return node;
  }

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
      var y = window.scrollY + 130;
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

  document.addEventListener('DOMContentLoaded', function () {
    initLightbox();
    initScrollSpy();
  });

  window.VBDocs = {
    el: el,
    openLightbox: openLightbox,
    closeLightbox: closeLightbox
  };
})();

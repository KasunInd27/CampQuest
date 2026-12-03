// components/home/HomeHero.jsx
// Cinematic homepage hero: night campsite photo with a live campfire (flames,
// embers, flickering firelight), twinkling stars, shooting stars, drifting
// clouds, desktop parallax and a staggered text entrance. Environmental motion is rendered on two small
// canvases by heroAmbience.js; under prefers-reduced-motion it shows a static
// scene.
import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import './HomeHero.css';
import { createHeroAmbience } from './heroAmbience';

import hero960 from '../../assets/hero/hero-night-camp-960.webp';
import hero1600 from '../../assets/hero/hero-night-camp-1600.webp';
import hero2560 from '../../assets/hero/hero-night-camp-2560.webp';
import hero3200 from '../../assets/hero/hero-night-camp-3200.webp';
import heroJpg from '../../assets/hero/hero-night-camp-1920.jpg';

export default function HomeHero() {
  const sectionRef = useRef(null);
  const mediaRef = useRef(null);
  const stageRef = useRef(null);
  const copyRef = useRef(null);
  const skyCanvasRef = useRef(null);
  const fireCanvasRef = useRef(null);

  // Expose the copy block's box as CSS vars so the sky layer can be masked
  // away from the headline and buttons at every breakpoint.
  useLayoutEffect(() => {
    const section = sectionRef.current;
    const copy = copyRef.current;
    if (!section || !copy) return undefined;

    const update = () => {
      const s = section.getBoundingClientRect();
      const c = copy.getBoundingClientRect();
      section.style.setProperty('--copy-l', `${Math.round(c.left - s.left)}px`);
      section.style.setProperty('--copy-r', `${Math.round(c.right - s.left)}px`);
      section.style.setProperty('--copy-t', `${Math.round(c.top - s.top)}px`);
      section.style.setProperty('--copy-b', `${Math.round(c.bottom - s.top)}px`);
    };
    update();

    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(update);
    ro.observe(section);
    ro.observe(copy);
    return () => ro.disconnect();
  }, []);

  // Stars, shooting stars, clouds, flames, embers, firelight and parallax.
  useEffect(() => {
    const section = sectionRef.current;
    const media = mediaRef.current;
    const stage = stageRef.current;
    const copy = copyRef.current;
    const skyCanvas = skyCanvasRef.current;
    const fireCanvas = fireCanvasRef.current;
    if (!section || !media || !stage || !copy || !skyCanvas?.getContext || !fireCanvas?.getContext) return undefined;

    const ambience = createHeroAmbience({ section, media, stage, copy, skyCanvas, fireCanvas });
    return () => ambience.destroy();
  }, []);

  return (
    <section ref={sectionRef} className="cq-hero" aria-labelledby="home-hero-heading">
      {/* Background scene */}
      <div ref={mediaRef} className="cq-hero__media" aria-hidden="true">
        <div ref={stageRef} className="cq-hero__stage">
          <picture>
            <source
              type="image/webp"
              srcSet={`${hero960} 960w, ${hero1600} 1600w, ${hero2560} 2560w, ${hero3200} 3200w`}
              sizes="(min-width: 1024px) 125vw, 170vh"
            />
            <img
              className="cq-hero__img"
              src={heroJpg}
              alt=""
              width="1920"
              height="1281"
              fetchPriority="high"
              decoding="async"
            />
          </picture>

          {/* Warm light pinned to the campfire in the photo */}
          <span className="cq-hero__glow cq-hero__glow--ambient" />
          <span className="cq-hero__glow cq-hero__glow--ground" />
          <span className="cq-hero__glow cq-hero__glow--people" />
          <span className="cq-hero__glow cq-hero__glow--tent" />
          <span className="cq-hero__glow cq-hero__glow--core" />

          {/* Flames + embers, positioned over the photo's fire */}
          <canvas ref={fireCanvasRef} className="cq-hero__fire-canvas" />
        </div>
      </div>

      {/* Readability shading */}
      <div className="cq-hero__shade" aria-hidden="true" />

      {/* Sky: stars + clouds. Above the shade so it isn't darkened, and
          masked away from the copy block. */}
      <div className="cq-hero__fx" aria-hidden="true">
        <canvas ref={skyCanvasRef} className="cq-hero__sky-canvas" />
      </div>

      {/* Content */}
      <div className="cq-hero__inner max-w-7xl mx-auto w-full px-5 sm:px-6 lg:px-8">
        <div ref={copyRef} className="cq-hero__copy">
          <p className="cq-hero__reveal cq-hero__eyebrow" style={{ '--i': 0 }}>
            Premium Camping Experience
          </p>

          <h1 id="home-hero-heading" className="cq-hero__reveal cq-hero__title" style={{ '--i': 1 }}>
            Your Adventure <span className="text-lime-500">Starts</span>
            <br className="hidden sm:block" /> With Quality Gear
          </h1>

          <p className="cq-hero__reveal cq-hero__lead" style={{ '--i': 2 }}>
            Rent or buy premium camping equipment for your next outdoor adventure.
            We&apos;ve got everything you need.
          </p>

          <div className="cq-hero__reveal cq-hero__actions" style={{ '--i': 3 }}>
            <Link to="/rent" className="cq-hero__btn cq-hero__btn--primary">
              Rent Equipment
            </Link>
            <Link to="/shop" className="cq-hero__btn cq-hero__btn--ghost">
              Shop Collection
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

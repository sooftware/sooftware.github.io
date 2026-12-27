import React, { useCallback, useEffect, useRef, useState } from 'react';
import styled from '@emotion/styled';

// <image-slider> from gatsby-remark-image-layout: one image at a time, swipe or arrows.
const ImageSlider: React.FC = ({ children }) => {
  const track = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(0);
  const slides = React.Children.toArray(children).filter(React.isValidElement);
  const last = slides.length - 1;

  const onScroll = useCallback(() => {
    const el = track.current;
    if (el?.clientWidth) {
      setCurrent(Math.round(el.scrollLeft / el.clientWidth));
    }
  }, []);

  // the reader may have swiped before hydration
  useEffect(onScroll, [onScroll]);

  const go = (index: number) => {
    const el = track.current;
    el?.scrollTo({ left: index * el.clientWidth, behavior: 'smooth' });
  };

  return (
    <Slider className="image-slider" role="group" aria-label="이미지 슬라이드">
      <Track ref={track} onScroll={onScroll}>
        {slides}
      </Track>
      <Arrow
        type="button"
        aria-label="이전 이미지"
        style={{ left: 10 }}
        disabled={current === 0}
        onClick={() => {
          go(current - 1);
        }}
      >
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10,3 L5,8 L10,13" /></svg>
      </Arrow>
      <Arrow
        type="button"
        aria-label="다음 이미지"
        style={{ right: 10 }}
        disabled={current === last}
        onClick={() => {
          go(current + 1);
        }}
      >
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6,3 L11,8 L6,13" /></svg>
      </Arrow>
      <Count>{`${current + 1} / ${slides.length}`}</Count>
    </Slider>
  );
};

const Slider = styled.div`
  position: relative;
  margin: 2em 0;
`;

const Track = styled.div`
  display: flex;
  align-items: center;
  overflow-x: auto;
  overflow-y: hidden;
  scroll-snap-type: x mandatory;
  overscroll-behavior-x: contain;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }
`;

const Arrow = styled.button`
  position: absolute;
  top: 50%;
  display: grid;
  place-items: center;
  padding: 0;
  width: 36px;
  height: 36px;
  color: #fff;
  background: rgba(25, 31, 40, 0.55);
  border: none;
  border-radius: 50%;
  cursor: pointer;
  transform: translateY(-50%);
  transition: background 0.15s;

  &:hover {
    background: rgba(25, 31, 40, 0.8);
  }

  &:disabled {
    display: none;
  }

  svg {
    width: 16px;
    height: 16px;
    fill: none;
    stroke: currentColor;
    stroke-width: 2.2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
`;

const Count = styled.div`
  position: absolute;
  top: 10px;
  right: 10px;
  padding: 3px 9px;
  color: #fff;
  font-size: 1.2rem;
  font-variant-numeric: tabular-nums;
  line-height: 1.5;
  background: rgba(25, 31, 40, 0.55);
  border-radius: 999px;
  pointer-events: none;
`;

export default ImageSlider;

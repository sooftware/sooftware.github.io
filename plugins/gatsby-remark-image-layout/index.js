/**
 * Image layout for posts, run before gatsby-remark-images.
 *
 * - Images written on the same line become a slider, one image at a time
 *   (rendered by src/components/ImageSlider.tsx):
 *     ![](a.png) ![](b.png)
 * - With widths that fit on one line they render side by side instead:
 *     <img src="a.png" width="25%"><img src="b.png" width="25%">
 * - A `width` on <img> is kept. gatsby-remark-images drops it when it swaps
 *   the tag for a responsive image, so the width moves onto a wrapper <div>.
 */
const path = require('path');
const sharp = require('sharp');

const IMG_TAG = /<img\b[^>]*>/gi;

const attr = (tag, name) => {
  const m = tag.match(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'));
  return m ? m[1] ?? m[2] ?? m[3] : '';
};

// "25%" stays a percentage, "500" becomes "500px"
const cssWidth = width => (/^\d+(\.\d+)?$/.test(width) ? `${width}px` : width);

const escapeAttr = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;');

const rowHtml = imgs =>
  '<div class="image-row">'
  + imgs
    .map(({ tag, width }) => {
      const style = width ? ` style="flex: 0 1 ${cssWidth(width)}"` : '';
      return `<div class="image-row-item"${style}>${tag}</div>`;
    })
    .join('')
  + '</div>';

// Side by side needs a width on some image, and room for all of them. The blog
// editor preview (isImageRow) follows the same rule.
const fitsInRow = imgs => {
  const total = imgs.reduce((sum, { width }) => sum + (/%$/.test(width) ? parseFloat(width) : 0), 0);
  return imgs.every(({ width }) => width) ? total <= 100 : imgs.some(({ width }) => width) && total < 100;
};

// width / height as displayed, 0 when the file can't be read (e.g. a remote image)
const aspectRatio = async (tag, dir) => {
  try {
    const { width, height, orientation } = await sharp(path.join(dir, decodeURI(attr(tag, 'src')))).metadata();
    return orientation >= 5 ? height / width : width / height;
  } catch {
    return 0;
  }
};

// Every slide gets the height of the widest image, so the page doesn't jump
// between slides, and no slide is taller than the screen.
const sliderHtml = async (imgs, dir) => {
  const ratios = await Promise.all(imgs.map(({ tag }) => aspectRatio(tag, dir)));
  const frame = Math.min(16 / 9, Math.max(...ratios));
  const style = ratio => [
    `width: ${Math.min(100, (ratio / frame) * 100).toFixed(2)}%`,
    `max-width: calc(min(70vh, 620px) * ${ratio.toFixed(4)})`,
    // keeps the height before the image loads, or Safari snaps to another slide
    `aspect-ratio: ${ratio.toFixed(4)}`,
  ].join('; ');

  return '<image-slider>'
    + imgs
      .map(({ tag }, i) => {
        const size = ratios.every(Boolean) ? ` style="${style(ratios[i])}"` : '';
        return `<div class="image-slide"><div class="image-slide-item"${size}>${tag}</div></div>`;
      })
      .join('')
    + '</image-slider>';
};

const sizedHtml = ({ tag, width }) =>
  `<div class="image-sized" style="width: ${cssWidth(width)}">${tag}</div>`;

// <img> tags in an html node that holds nothing but images
const onlyImgTags = value => {
  const tags = value.match(IMG_TAG) || [];
  const rest = value.replace(IMG_TAG, '').replace(/<br\s*\/?>/gi, '').trim();
  return tags.length && !rest ? tags.map(tag => ({ tag, width: attr(tag, 'width') })) : null;
};

// images in a paragraph that holds nothing but images (markdown images and/or <img> tags)
const onlyImagesIn = paragraph => {
  const imgs = [];
  for (const child of paragraph.children) {
    if (child.type === 'image') {
      imgs.push({
        tag: `<img src="${escapeAttr(child.url)}" alt="${escapeAttr(child.alt || '')}">`,
        width: '',
      });
    } else if (child.type === 'html' && onlyImgTags(child.value)) {
      imgs.push(...onlyImgTags(child.value));
    } else if (!(child.type === 'text' && !child.value.trim())) {
      return null;
    }
  }

  return imgs;
};

const walk = (node, fn, parent = null) => {
  fn(node, parent);
  (node.children || []).forEach(child => walk(child, fn, node));
};

module.exports = async ({ markdownAST, markdownNode, getNode }) => {
  const { dir = '' } = getNode(markdownNode.parent) || {};
  const pending = [];
  const layOut = (node, imgs) => {
    if (fitsInRow(imgs)) {
      node.value = rowHtml(imgs);
    } else {
      pending.push(sliderHtml(imgs, dir).then(html => {
        node.value = html;
      }));
    }
  };

  walk(markdownAST, (node, parent) => {
    if (node.type === 'paragraph') {
      const imgs = onlyImagesIn(node);
      if (imgs && imgs.length >= 2) {
        node.type = 'html';
        layOut(node, imgs);
        delete node.children;
      }
      return;
    }

    // an <img> inline with text stays as is (a <div> can't sit inside a <p>)
    if (node.type === 'html' && parent?.type !== 'paragraph') {
      const imgs = onlyImgTags(node.value);
      if (!imgs) {
        return;
      }

      if (imgs.length >= 2) {
        layOut(node, imgs);
      } else if (imgs[0].width) {
        node.value = sizedHtml(imgs[0]);
      }
    }
  });

  await Promise.all(pending);
  return markdownAST;
};

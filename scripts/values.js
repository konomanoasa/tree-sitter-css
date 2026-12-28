// Compile finite sequences of CSS component values. Tree-sitter handles nesting.
const unordered = (...items) => ({ kind: "unordered", items });
const seq = (...items) => ({ kind: "sequence", items });
const alt = (...items) => ({ kind: "choice", items });
const opt = (...items) => alt(seq(), seq(...items));
const many = (...items) => ({ kind: "repeat", items: [seq(...items)] });
const plus = (...items) => seq(...items, many(...items));
const list = (item) => seq(item, many(",", item));
const times = (item, min, max = min) =>
  seq(
    ...Array.from({ length: max }, (_, index) =>
      index < min ? item : opt(item),
    ),
  );
const words = (names) => alt(...names.split(" "));
const calls = (names) => alt(...names.split(" ").map((name) => `${name}()`));
const cssWide = words("inherit initial unset revert revert-layer");
const number = words("<zero> <integer> <number> <math>");
const percent = words("<percent> <math>");
const fraction = alt(number, percent);
const angle = words("<angle> <math>");
const lengthValue = words("<zero> <length> <math>");
const distance = alt(lengthValue, percent);
const integer = words("<integer> <zero> <math>");
const properties = new Map();
const functions = new Map();
const descriptors = {
  face: new Map(),
  profile: new Map(),
  palette: new Map(),
  counter: new Map(),
  page: new Map(),
  viewport: new Map(),
};
function define(table, names, rule) {
  for (const name of names.split(" ")) {
    if (!name || table.has(name))
      throw new Error(`Duplicate value grammar for ${name}`);
    table.set(name, rule);
  }
}
const prop = (names, rule) => define(properties, names, rule);
const fn = (names, rule) => define(functions, names, rule);

prop("all", cssWide);
const containerName = alt("none", plus("<container-name>"));
const containerType = alt(
  "normal",
  unordered(words("size inline-size"), "scroll-state", "anchored"),
);
prop("container-name", containerName);
prop("container-type", containerType);
prop("container", seq(containerName, opt("/", containerType)));
prop(
  "contain",
  alt(
    words("none strict content"),
    unordered(words("size inline-size"), "layout", "style", "paint"),
  ),
);
prop("content-visibility", words("visible auto hidden"));

const color = alt(
  "<color>",
  "<hex>",
  calls(
    "rgb rgba hsl hsla hwb lab lch oklab oklch color color-mix light-dark contrast-color device-cmyk",
  ),
);
const alpha = alt(fraction, "none");
const hue = alt(angle, number, "none");
const slashAlpha = opt("/", alpha);
const rgbChannels = times(alpha, 3);
const relative = (symbols, channels = 3) => {
  const channel = alt(alpha, angle, words(symbols));
  return seq(
    "from",
    color,
    times(channel, channels),
    opt("/", alt(channel, "alpha")),
  );
};
const legacy = (part) => seq(part, ",", part, ",", part, opt(",", fraction));
fn(
  "rgb rgba",
  alt(
    seq(rgbChannels, slashAlpha),
    legacy(number),
    legacy(percent),
    relative("r g b"),
  ),
);
fn(
  "hsl hsla",
  alt(
    seq(hue, alpha, alpha, slashAlpha),
    seq(alt(angle, number), ",", fraction, ",", fraction, opt(",", fraction)),
    relative("h s l"),
  ),
);
fn("hwb", alt(seq(hue, alpha, alpha, slashAlpha), relative("h w b")));
fn("lab oklab", alt(seq(rgbChannels, slashAlpha), relative("l a b")));
fn("lch oklch", alt(seq(alpha, alpha, hue, slashAlpha), relative("l c h")));
const space = words(
  "srgb srgb-linear display-p3 display-p3-linear a98-rgb prophoto-rgb rec2020 xyz xyz-d50 xyz-d65 rec2100-pq rec2100-hlg",
);
fn(
  "color",
  alt(
    seq(space, rgbChannels, slashAlpha),
    seq("<dashed>", plus(alpha), slashAlpha),
    seq(
      "from",
      color,
      alt(space, "<dashed>"),
      plus(alt(alpha, words("r g b x y z"))),
      opt("/", alt(alpha, "alpha")),
    ),
  ),
);
const interpolation = seq(
  "in",
  alt(
    space,
    words("lab oklab <dashed>"),
    seq(
      words("hsl hwb lch oklch"),
      opt(words("shorter longer increasing decreasing"), "hue"),
    ),
  ),
);
const weighted = (item) => alt(seq(item, opt(percent)), seq(percent, item));
fn("color-mix", seq(opt(interpolation, ","), list(weighted(color))));
fn("light-dark", seq(color, ",", color));
fn("contrast-color", color);
fn(
  "device-cmyk",
  alt(
    seq(times(alpha, 4), slashAlpha, opt(",", color)),
    relative("c m y k", 4),
  ),
);
prop(
  "color background-color border-top-color border-right-color border-bottom-color border-left-color border-inline-start-color border-inline-end-color border-block-start-color border-block-end-color text-decoration-color text-emphasis-color fill-color",
  color,
);
prop("accent-color caret-color", alt("auto", color));
prop("outline-color", alt("invert", "auto", color));
prop("border-color", times(color, 1, 4));
prop("border-inline-color border-block-color", times(color, 1, 2));
prop(
  "opacity fill-opacity stroke-opacity flood-opacity stop-opacity",
  fraction,
);
prop(
  "color-scheme",
  alt("normal", seq(opt("only"), plus("<ident>"), opt("only"))),
);
prop("forced-color-adjust", words("auto none preserve-parent-color"));
prop("print-color-adjust color-adjust", words("economy exact"));
const dynamicRange = words(
  "standard no-limit constrained dynamic-range-limit-mix()",
);
prop("dynamic-range-limit", dynamicRange);
fn(
  "dynamic-range-limit-mix",
  list(alt(seq(dynamicRange, percent), seq(percent, dynamicRange))),
);

const ident = "<ident>";
const string = "<string>";
const custom = "<custom>";
const url = alt("<url>", "src()");
const concreteImage = alt(
  url,
  calls(
    "linear-gradient radial-gradient conic-gradient repeating-linear-gradient repeating-radial-gradient repeating-conic-gradient image image-set cross-fade paint filter stripes",
  ),
);
const image = alt(concreteImage, "element()");
const bgImage = alt(image, "none");
const horizontal = words("left right x-start x-end inline-start inline-end");
const vertical = words("top bottom y-start y-end block-start block-end");
const coord = alt(distance, "center");
const position = alt(
  seq(alt(horizontal, coord), opt(alt(vertical, coord))),
  seq(vertical, opt(alt(horizontal, "center"))),
  seq(horizontal, opt(distance), vertical, opt(distance)),
  seq(vertical, opt(distance), horizontal, opt(distance)),
);
const direction = alt(
  angle,
  "<zero>",
  seq(
    "to",
    alt(seq(horizontal, opt(vertical)), seq(vertical, opt(horizontal))),
  ),
);
const reversible = (a, b) => alt(seq(a, opt(b)), seq(b, opt(a)));
const stop = (point) => seq(color, times(point, 0, 2));
const stops = (point) =>
  seq(stop(point), many(",", opt(point, ","), stop(point)));
const polar = alt(angle, percent, "<zero>");
const atPosition = seq("at", position);
const radial = alt(
  words(
    "circle ellipse closest-side farthest-side closest-corner farthest-corner",
  ),
  distance,
);
fn(
  "linear-gradient repeating-linear-gradient",
  seq(opt(reversible(direction, interpolation), ","), stops(distance)),
);
fn(
  "radial-gradient repeating-radial-gradient",
  seq(
    opt(
      alt(
        seq(times(radial, 1, 3), opt(atPosition), opt(interpolation)),
        seq(atPosition, opt(interpolation)),
        seq(interpolation, times(radial, 0, 3), opt(atPosition)),
      ),
      ",",
    ),
    stops(distance),
  ),
);
fn(
  "conic-gradient repeating-conic-gradient",
  seq(
    opt(
      alt(
        seq("from", polar, opt(atPosition), opt(interpolation)),
        seq(atPosition, opt(interpolation)),
        seq(interpolation, opt("from", polar), opt(atPosition)),
      ),
      ",",
    ),
    stops(polar),
  ),
);
fn(
  "image-set",
  list(
    seq(
      alt(image, string),
      opt(reversible(words("<resolution> <math>"), "type()")),
    ),
  ),
);
fn("type", string);
fn(
  "image",
  seq(
    opt(words("ltr rtl")),
    alt(seq(alt(url, string), opt(",", color)), color),
  ),
);
fn("cross-fade", list(weighted(alt(image, color))));
fn("element", words("<hash> <hex>"));
fn("paint", seq(custom, many(",", plus("<component>"))));
fn("stripes", list(reversible(color, alt(distance, "<flex>"))));
fn("src url", seq(string, many(alt(ident, "<function>"))));
prop("background-image mask-image", list(bgImage));
prop("list-style-image border-image-source mask-border-source", bgImage);
prop("object-fit", words("fill contain cover none scale-down"));
prop("object-position", position);
prop(
  "image-rendering",
  words("auto smooth high-quality crisp-edges pixelated"),
);
prop(
  "image-orientation",
  alt(words("from-image none flip"), seq(angle, opt("flip"))),
);
prop("image-resolution", reversible(alt("<resolution>", "from-image"), "snap"));
prop("image-animation", words("normal running paused stopped"));
const box = words("border-box padding-box content-box");
const visual = alt(box, words("fill-box stroke-box view-box"));
const bgSize = alt(words("cover contain"), times(alt("auto", distance), 1, 2));
const repeatStyle = alt(
  words("repeat-x repeat-y"),
  times(words("repeat no-repeat round space"), 1, 2),
);
const attachment = words("scroll fixed local");
const positionSize = seq(position, opt("/", bgSize));
const backgroundLayer = plus(
  alt(positionSize, bgImage, repeatStyle, attachment, box, "text"),
);
prop(
  "background",
  seq(
    many(backgroundLayer, ","),
    alt(
      backgroundLayer,
      seq(opt(backgroundLayer), color, opt(backgroundLayer)),
    ),
  ),
);
prop(
  "background-position mask-position fill-position stroke-position",
  list(position),
);
prop("background-tbd", list(backgroundLayer));
prop(
  "background-repeat-x background-repeat-y background-repeat-block background-repeat-inline",
  list(words("repeat space round no-repeat")),
);
prop(
  "background-position-inline background-position-block",
  list(alt(coord, seq(words("start end"), opt(distance)))),
);
prop("background-position-x", list(alt(coord, seq(horizontal, opt(distance)))));
prop("background-position-y", list(alt(coord, seq(vertical, opt(distance)))));
prop("background-size mask-size fill-size stroke-size", list(bgSize));
prop(
  "background-repeat mask-repeat fill-repeat stroke-repeat",
  list(repeatStyle),
);
prop("background-attachment", list(attachment));
prop("background-origin", list(box));
prop("background-clip", list(alt(box, words("text border-area"))));
const borderStyle = words(
  "none hidden dotted dashed solid double groove ridge inset outset",
);
const borderWidth = alt(words("thin medium thick"), lengthValue);
const border = unordered(borderStyle, borderWidth, color);
prop(
  "border border-top border-right border-bottom border-left border-inline border-block border-inline-start border-inline-end border-block-start border-block-end",
  border,
);
prop(
  "outline",
  unordered(alt(borderStyle, "auto"), borderWidth, alt(color, "invert")),
);
prop("border-width", times(borderWidth, 1, 4));
prop("border-style", times(borderStyle, 1, 4));
prop("border-inline-width border-block-width", times(borderWidth, 1, 2));
prop("border-inline-style border-block-style", times(borderStyle, 1, 2));
prop(
  "border-top-width border-right-width border-bottom-width border-left-width border-inline-start-width border-inline-end-width border-block-start-width border-block-end-width outline-width",
  borderWidth,
);
prop(
  "border-top-style border-right-style border-bottom-style border-left-style border-inline-start-style border-inline-end-style border-block-start-style border-block-end-style",
  borderStyle,
);
prop(
  "border-radius",
  seq(times(distance, 1, 4), opt("/", times(distance, 1, 4))),
);
prop(
  "border-top-left-radius border-top-right-radius border-bottom-left-radius border-bottom-right-radius border-start-start-radius border-start-end-radius border-end-start-radius border-end-end-radius",
  times(distance, 1, 2),
);
const corner = words("round scoop bevel notch square squircle superellipse()");
fn("superellipse", alt(number, words("infinity -infinity")));
prop("corner-shape", times(corner, 1, 4));
prop(
  "corner-top-left-shape corner-top-right-shape corner-bottom-left-shape corner-bottom-right-shape corner-start-start-shape corner-start-end-shape corner-end-start-shape corner-end-end-shape",
  corner,
);
const edges =
  "top right bottom left block-start block-end inline-start inline-end".split(
    " ",
  );
const sides = (prefix, suffix) =>
  edges.map((edge) => prefix + edge + suffix).join(" ");
const sideRadius = seq(times(distance, 1, 2), opt("/", times(distance, 1, 2)));
prop(sides("border-", "-radius"), sideRadius);
prop(sides("corner-", "-shape"), times(corner, 1, 2));
prop(
  "corner-top-left corner-top-right corner-bottom-left corner-bottom-right corner-start-start corner-start-end corner-end-start corner-end-end",
  reversible(times(distance, 1, 2), corner),
);
prop(sides("corner-", ""), reversible(sideRadius, times(corner, 1, 2)));
prop(
  "corner",
  reversible(properties.get("border-radius"), properties.get("corner-shape")),
);
prop(
  "border-limit",
  alt(
    "all",
    seq(words("sides corners"), opt(distance)),
    seq(words("top right bottom left"), distance),
  ),
);
prop(
  `${sides("border-", "-clip")} border-block-clip border-inline-clip border-clip`,
  alt("none", plus(alt(distance, "<flex>"))),
);
const borderSlice = alt(
  seq(times(fraction, 1, 4), opt("fill")),
  seq("fill", times(fraction, 1, 4)),
);
const borderExtent = times(alt(distance, number, "auto"), 1, 4);
const outset = times(alt(lengthValue, number), 1, 4);
const borderRepeat = times(words("stretch repeat round space"), 1, 2);
prop("border-image-slice mask-border-slice", borderSlice);
prop("border-image-width mask-border-width", borderExtent);
prop("border-image-outset mask-border-outset", outset);
prop("border-image-repeat mask-border-repeat", borderRepeat);
prop(
  "border-image mask-border",
  plus(
    alt(
      bgImage,
      borderRepeat,
      seq(
        borderSlice,
        opt("/", alt(seq(borderExtent, opt("/", outset)), seq("/", outset))),
      ),
    ),
  ),
);
const shadow = (count, inset) =>
  alt(
    seq(
      opt(inset),
      opt(color),
      times(lengthValue, 2, count),
      opt(color),
      opt(inset),
    ),
    seq(color, inset, times(lengthValue, 2, count)),
  );
prop("box-shadow", alt("none", list(shadow(4, "inset"))));
const textShadow = alt(
  seq(color, times(lengthValue, 2, 3)),
  seq(times(lengthValue, 2, 3), opt(color)),
);
prop("text-shadow", alt("none", list(textShadow)));
prop("outline-offset", lengthValue);
prop("outline-style", alt(borderStyle, "auto"));
prop("box-shadow-color stroke-color", list(color));
prop("box-shadow-offset", list(alt("none", times(lengthValue, 1, 2))));
prop("box-shadow-blur box-shadow-spread", list(lengthValue));
prop("box-shadow-position", list(words("outset inset")));
for (const [suffix, part] of [
  ["", border],
  ["-width", borderWidth],
  ["-style", borderStyle],
  ["-color", color],
]) {
  const kind = `gap-rule${suffix}`;
  fn(kind, seq(alt(integer, "auto"), ",", list(part)));
  prop(
    `column-rule${suffix} row-rule${suffix} rule${suffix}`,
    list(alt(part, `repeat()@${kind}`)),
  );
}
const gapInset = alt(distance, "overlap-join");
const insetPair = times(gapInset, 1, 2);
for (const prefix of ["row-rule", "column-rule", "rule"]) {
  prop(`${prefix}-break`, words("none normal intersection"));
  prop(`${prefix}-visibility-items`, words("normal all around between"));
  prop(`${prefix}-inset`, seq(insetPair, opt("/", insetPair)));
  prop(`${prefix}-inset-start ${prefix}-inset-end`, gapInset);
  for (const side of ["cap", "junction"]) {
    const insetName = `${prefix}-inset-${side}`;
    prop(insetName, insetPair);
    if (prefix !== "rule")
      prop(`${insetName}-start ${insetName}-end`, gapInset);
  }
}
prop("rule-overlap", words("row-over-column column-over-row"));
const blend = words(
  "normal multiply screen overlay darken lighten color-dodge color-burn hard-light soft-light difference exclusion hue saturation color luminosity",
);
prop("mix-blend-mode", alt(blend, words("plus-lighter plus-darker")));
prop("background-blend-mode", list(blend));
prop("isolation", words("auto isolate"));
const composite = words("add subtract intersect exclude");
const mode = words("alpha luminance match-source");
prop(
  "mask",
  list(
    plus(
      alt(
        bgImage,
        positionSize,
        repeatStyle,
        visual,
        "no-clip",
        mode,
        composite,
      ),
    ),
  ),
);
prop("mask-mode", list(mode));
prop("mask-composite", list(composite));
prop("mask-clip", list(alt(visual, "no-clip")));
prop("mask-origin", list(visual));
prop("mask-type mask-border-mode", words("alpha luminance"));
const filtering = plus(
  alt(
    url,
    calls(
      "blur brightness contrast drop-shadow grayscale hue-rotate invert opacity saturate sepia",
    ),
  ),
);
fn("blur", opt(lengthValue));
fn(
  "brightness contrast grayscale invert opacity saturate sepia",
  opt(fraction),
);
fn("hue-rotate", opt(alt(angle, "<zero>")));
fn("drop-shadow", textShadow);
fn("filter", seq(alt(image, string), ",", filtering));
prop("filter backdrop-filter", alt("none", filtering));
const paint = alt(
  words("none context-fill context-stroke child child()"),
  color,
);
prop(
  "fill stroke fill-image stroke-image",
  list(alt(paint, seq(image, opt(paint)))),
);
prop(
  "fill-origin stroke-origin",
  alt("match-parent", box, "fill-box", "stroke-box"),
);
prop("fill-break stroke-break", words("bounding-box slice clone"));
prop("stroke-align", words("center inset outset"));
prop("stroke-dash-corner", alt("none", lengthValue));
prop(
  "stroke-dash-justify",
  alt(
    "none",
    reversible(words("stretch compress"), reversible("dashes", "gaps")),
  ),
);
prop("text-anchor", words("start middle end"));
fn("child", integer);
prop("fill-rule clip-rule", words("nonzero evenodd"));
prop("stroke-width stroke-dashoffset", alt(number, distance));
prop("stroke-linecap", words("butt round square"));
prop("stroke-linejoin", words("miter miter-clip round bevel arcs"));
prop("stroke-miterlimit", number);
prop(
  "stroke-dasharray",
  alt(
    "none",
    seq(alt(number, distance), many(opt(","), alt(number, distance))),
  ),
);
prop("paint-order", alt("normal", times(words("fill stroke markers"), 1, 3)));
prop("flood-color lighting-color stop-color", color);

const time = words("<time> <math>");
const family = alt(string, plus(custom));
const families = list(family);
const fontStyle = alt(words("normal italic"), seq("oblique", opt(angle)));
const weight = alt(number, words("normal bold"));
const width = alt(
  percent,
  words(
    "normal ultra-condensed extra-condensed condensed semi-condensed semi-expanded expanded extra-expanded ultra-expanded",
  ),
);
const fontSize = alt(
  distance,
  words(
    "xx-small x-small small medium large x-large xx-large xxx-large smaller larger math",
  ),
);
const lineHeight = alt("normal", number, distance);
const settings = alt(
  "normal",
  list(seq(string, opt(alt(integer, "on", "off")))),
);
const variations = alt("normal", list(seq(string, number)));
const weightValue = alt(weight, words("bolder lighter"));
prop("font-family", families);
prop("font-size", fontSize);
prop("font-weight", weightValue);
prop("font-style", fontStyle);
prop("font-width font-stretch", width);
prop("font-feature-settings", settings);
prop("font-variation-settings", variations);
prop(
  "font",
  alt(
    words("caption icon menu message-box small-caption status-bar"),
    seq(
      times(
        alt(
          fontStyle,
          "small-caps",
          weightValue,
          words(
            "ultra-condensed extra-condensed condensed semi-condensed semi-expanded expanded extra-expanded ultra-expanded",
          ),
        ),
        0,
        4,
      ),
      fontSize,
      opt("/", lineHeight),
      families,
    ),
  ),
);
prop("font-optical-sizing", words("auto none"));
prop("font-kerning", words("auto normal none"));
prop(
  "font-size-adjust",
  alt(
    "none",
    seq(
      opt(words("ex-height cap-height ch-width ic-width ic-height")),
      alt(number, "from-font"),
    ),
  ),
);
prop("font-palette", words("normal light dark <dashed> palette-mix()"));
fn(
  "palette-mix",
  seq(
    interpolation,
    ",",
    list(weighted(words("normal light dark <dashed> palette-mix()"))),
  ),
);
prop("font-language-override", alt("normal", string));
const caps = words(
  "small-caps all-small-caps petite-caps all-petite-caps unicase titling-caps",
);
const numericVariants = unordered(
  words("lining-nums oldstyle-nums"),
  words("proportional-nums tabular-nums"),
  words("diagonal-fractions stacked-fractions"),
  "ordinal",
  "slashed-zero",
);
const eastAsian = unordered(
  words("jis78 jis83 jis90 jis04 simplified traditional"),
  words("full-width proportional-width"),
  "ruby",
);
const ligatures = unordered(
  words("common-ligatures no-common-ligatures"),
  words("discretionary-ligatures no-discretionary-ligatures"),
  words("historical-ligatures no-historical-ligatures"),
  words("contextual no-contextual"),
);
const alternates = words(
  "stylistic() historical-forms styleset() character-variant() swash() ornaments() annotation()",
);
fn("stylistic swash ornaments annotation", custom);
fn("styleset character-variant", list(custom));
prop("font-variant-position", words("normal sub super"));
prop("font-variant-caps", alt("normal", caps));
prop("font-variant-numeric", alt("normal", numericVariants));
prop("font-variant-east-asian", alt("normal", eastAsian));
prop("font-variant-ligatures", alt("none", "normal", ligatures));
prop("font-variant-emoji", words("normal text emoji unicode"));
prop("font-variant-alternates", alt("normal", plus(alternates)));
prop(
  "font-variant",
  alt(
    words("normal none"),
    plus(
      alt(
        caps,
        numericVariants,
        eastAsian,
        ligatures,
        alternates,
        words("sub super text emoji unicode"),
      ),
    ),
  ),
);
prop(
  "font-synthesis",
  alt(
    "none",
    unordered("weight", words("style oblique-only"), "small-caps", "position"),
  ),
);
prop(
  "font-synthesis-weight font-synthesis-small-caps font-synthesis-position",
  words("auto none"),
);
prop("font-synthesis-style", words("auto none oblique-only"));
define(descriptors.face, "font-named-instance", alt("auto", string));
define(
  descriptors.face,
  "superscript-position-override subscript-position-override superscript-size-override subscript-size-override",
  times(alt(percent, "normal", "from-font"), 1, 2),
);
define(descriptors.profile, "components", list(ident));
prop("line-height", lineHeight);
fn("local", family);
fn(
  "format",
  alt(
    string,
    words("collection embedded-opentype opentype svg truetype woff woff2"),
  ),
);
fn(
  "tech",
  list(
    words(
      "features-opentype features-aat features-graphite color-colrv0 color-colrv1 color-svg color-sbix color-cbdt variations palettes incremental incremental-patch incremental-range incremental-auto",
    ),
  ),
);
define(
  descriptors.face,
  "src",
  list(alt("local()", seq(url, opt("format()"), opt("tech()")))),
);
define(descriptors.face, "font-family", family);
define(descriptors.face, "font-weight", alt("auto", times(weight, 1, 2)));
define(
  descriptors.face,
  "font-style",
  alt("auto", fontStyle, seq("oblique", times(angle, 2))),
);
define(
  descriptors.face,
  "font-width font-stretch",
  alt("auto", times(width, 1, 2)),
);
define(
  descriptors.face,
  "font-display",
  words("auto block swap fallback optional"),
);
define(descriptors.face, "font-feature-settings", settings);
define(descriptors.face, "font-variation-settings", variations);
define(descriptors.face, "size-adjust", percent);
define(
  descriptors.face,
  "ascent-override descent-override line-gap-override",
  times(alt("normal", percent), 1, 2),
);
define(descriptors.palette, "font-family", families);
define(descriptors.palette, "base-palette", alt(integer, "light", "dark"));
define(descriptors.palette, "override-colors", list(seq(integer, color)));
define(descriptors.profile, "src", url);
define(
  descriptors.profile,
  "rendering-intent",
  words("relative-colorimetric absolute-colorimetric perceptual saturation"),
);
prop("glyph-orientation-vertical", alt("auto", angle, number));
prop("direction", words("ltr rtl"));
prop(
  "writing-mode",
  words("horizontal-tb vertical-rl vertical-lr sideways-rl sideways-lr"),
);
prop(
  "unicode-bidi",
  words("normal embed isolate bidi-override isolate-override plaintext"),
);
prop(
  "text-orientation",
  words("mixed upright sideways sideways-right use-glyph-orientation"),
);
prop("text-combine-upright", alt("none", "all", seq("digits", opt(integer))));
prop("ruby-align", words("start center space-between space-around"));
prop("ruby-merge", words("separate merge auto"));
prop(
  "ruby-position",
  alt("inter-character", reversible("alternate", words("over under"))),
);
prop("ruby-overhang", words("auto none"));

const collapse = words(
  "collapse preserve preserve-breaks preserve-spaces break-spaces discard",
);
const wrapMode = words("wrap nowrap");
const wrapStyle = words("auto balance stable pretty avoid-short-last-line");
prop("white-space-collapse", collapse);
prop(
  "white-space-trim",
  alt("none", plus(words("discard-before discard-after discard-inner"))),
);
prop(
  "white-space",
  alt(
    words("normal pre pre-wrap pre-line"),
    plus(
      alt(
        collapse,
        wrapMode,
        words("discard-before discard-after discard-inner"),
      ),
    ),
  ),
);
prop("text-wrap", reversible(wrapMode, wrapStyle));
prop("text-wrap-mode", wrapMode);
prop("text-wrap-style", wrapStyle);
prop("line-break", words("auto loose normal strict anywhere"));
prop(
  "word-break",
  words("normal break-all keep-all manual auto-phrase break-word"),
);
prop("overflow-wrap word-wrap", words("normal break-word anywhere"));
prop("hyphens", words("none manual auto"));
prop("hyphenate-character", alt("auto", string));
prop("hyphenate-limit-chars", times(alt("auto", integer), 1, 3));
prop("letter-spacing word-spacing", alt("normal", distance));
prop("tab-size", alt(number, lengthValue));
prop(
  "text-transform",
  alt(
    words("none math-auto math-script"),
    plus(words("capitalize uppercase lowercase full-width full-size-kana")),
  ),
);
const alignment = words("start end left right center justify match-parent");
prop("text-align", alt(alignment, "justify-all", seq(string, opt(alignment))));
prop("text-align-all", alt(alignment, string));
prop("text-group-align", words("none start end left right center"));
prop(
  "word-space-transform",
  alt(
    "none",
    seq(words("space ideographic-space"), opt("auto-phrase")),
    seq("auto-phrase", words("space ideographic-space")),
  ),
);
prop("wrap-inside", words("auto avoid"));
prop(
  "wrap-before wrap-after",
  words("auto avoid avoid-line avoid-flex line flex"),
);
prop("hyphenate-limit-zone", distance);
prop("hyphenate-limit-lines", alt("no-limit", integer));
prop("hyphenate-limit-last", words("none always column page spread"));
prop("line-padding", lengthValue);
const spacingTrim = words(
  "space-all normal space-first trim-start trim-both trim-all",
);
const autospace = alt(
  "no-autospace",
  unordered(
    "ideograph-alpha",
    "ideograph-numeric",
    "punctuation",
    words("insert replace"),
  ),
);
prop("text-autospace", alt("normal", "auto", autospace));
prop("text-spacing-trim", alt("auto", spacingTrim));
prop("text-spacing", alt("none", "auto", reversible(spacingTrim, autospace)));
prop("text-decoration-skip text-decoration-skip-inset", words("none auto"));
prop("text-decoration-skip-self", words("none objects"));
prop("text-decoration-skip-box", words("none all"));
prop(
  "text-decoration-skip-spaces",
  alt("none", "all", reversible("start", "end")),
);
prop(
  "text-emphasis-skip",
  unordered("spaces", "punctuation", "symbols", "narrow"),
);
prop("text-align-last", alt("auto", alignment));
prop("text-justify", words("auto none inter-word inter-character distribute"));
prop(
  "text-indent",
  alt(
    seq(distance, opt(reversible("hanging", "each-line"))),
    seq(reversible("hanging", "each-line"), distance),
  ),
);
prop(
  "hanging-punctuation",
  alt("none", unordered("first", "last", words("allow-end force-end"))),
);
const decorationLine = alt(
  words("none spelling-error grammar-error"),
  plus(words("underline overline line-through blink")),
);
const decorationStyle = words("solid double dotted dashed wavy");
const thickness = alt(distance, words("auto from-font"));
prop("text-decoration-line", decorationLine);
prop("text-decoration-style", decorationStyle);
prop("text-decoration-thickness", thickness);
prop(
  "text-decoration",
  unordered(decorationLine, decorationStyle, thickness, color),
);
prop("text-underline-offset", alt("auto", distance));
prop(
  "text-underline-position",
  alt("auto", reversible(words("from-font under"), words("left right"))),
);
prop("text-decoration-skip-ink", words("auto none all"));
const emphasis = alt(
  "none",
  string,
  reversible(
    words("filled open"),
    words("dot circle double-circle triangle sesame"),
  ),
);
prop("text-emphasis-style", emphasis);
prop("text-emphasis", reversible(emphasis, color));
prop(
  "text-emphasis-position",
  alt(
    seq(words("over under"), opt(words("left right"))),
    seq(words("left right"), words("over under")),
  ),
);

const counterStyle = alt(custom, "symbols()");
const symbol = alt(string, custom, image);
fn(
  "symbols",
  seq(
    opt(words("cyclic numeric alphabetic symbolic fixed")),
    plus(alt(string, image)),
  ),
);
fn("counter", seq(custom, opt(",", alt(counterStyle, "none"))));
fn("counters", seq(custom, ",", string, opt(",", alt(counterStyle, "none"))));
fn("reversed running", custom);
fn("leader", alt(string, words("dotted solid space")));
fn(
  "target-counter",
  seq(alt(url, string), ",", custom, opt(",", counterStyle)),
);
fn(
  "target-counters",
  seq(alt(url, string), ",", custom, ",", string, opt(",", counterStyle)),
);
fn(
  "target-text",
  seq(alt(url, string), opt(",", words("content before after first-letter"))),
);
fn("content", opt(words("text before after first-letter marker")));
const running = seq(custom, opt(",", words("first start last first-except")));
fn("string", running);
const counters = calls("counter counters target-counter target-counters");
fn("running-element", running);
const generated = alt(
  concreteImage,
  "element()@running-element",
  string,
  counters,
  words(
    "contents open-quote close-quote no-open-quote no-close-quote leader() target-text() string() content()",
  ),
);
prop(
  "content",
  alt(
    words("normal none"),
    seq(plus(generated), opt("/", plus(alt(counters, string)))),
  ),
);
prop("bookmark-level", alt("none", integer));
prop("bookmark-label", plus(generated));
prop("bookmark-state", words("open closed"));
prop("footnote-display", words("block inline compact"));
prop("footnote-policy", words("auto line block"));
prop("string-set", alt("none", list(seq(custom, plus(generated)))));
prop("quotes", alt(words("auto none"), plus(string, string)));
prop(
  "counter-reset",
  alt("none", plus(alt(custom, "reversed()"), opt(integer))),
);
prop("counter-increment counter-set", alt("none", plus(custom, opt(integer))));
const marker = alt(counterStyle, string, "none");
prop("list-style-type", marker);
prop("list-style-position", words("inside outside"));
prop("list-style", unordered(words("inside outside"), marker, bgImage));
prop("marker-side", words("match-self match-parent"));
define(
  descriptors.counter,
  "system",
  alt(
    words("cyclic numeric alphabetic symbolic additive"),
    seq("fixed", opt(integer)),
    seq("extends", custom),
  ),
);
define(descriptors.counter, "symbols", plus(symbol));
define(descriptors.counter, "negative", times(symbol, 1, 2));
define(descriptors.counter, "prefix suffix", symbol);
define(
  descriptors.counter,
  "range",
  alt("auto", list(times(alt(integer, "infinite"), 2))),
);
const indexedSymbol = alt(seq(integer, symbol), seq(symbol, integer));
define(descriptors.counter, "pad", indexedSymbol);
define(descriptors.counter, "additive-symbols", list(indexedSymbol));
define(descriptors.counter, "fallback", custom);
define(
  descriptors.counter,
  "speak-as",
  words("auto bullets numbers words spell-out <custom>"),
);
prop("speak", words("auto never always"));
prop(
  "speak-as",
  alt(
    "normal",
    plus(words("spell-out digits literal-punctuation no-punctuation")),
  ),
);
prop(
  "voice-volume",
  alt(
    "silent",
    reversible(words("x-soft soft medium loud x-loud"), "<decibel>"),
  ),
);
prop(
  "voice-balance",
  alt(number, words("left center right leftwards rightwards")),
);
prop("voice-duration", alt("auto", time));
prop(
  "voice-rate",
  reversible(words("normal x-slow slow medium fast x-fast"), percent),
);
prop("voice-stress", words("normal strong moderate none reduced"));
prop(
  "voice-pitch voice-range",
  alt(
    seq("absolute", "<frequency>"),
    seq("<frequency>", "absolute"),
    reversible(
      words("x-low low medium high x-high"),
      alt("<frequency>", "<semitone>", percent),
    ),
  ),
);
prop(
  "voice-family",
  alt(
    "preserve",
    list(
      alt(
        family,
        seq(
          opt(words("child young old")),
          words("male female neutral"),
          opt(integer),
        ),
      ),
    ),
  ),
);
const pause = alt(time, words("none x-weak weak medium strong x-strong"));
const cue = alt("none", seq(url, opt("<decibel>")));
prop("pause-before pause-after rest-before rest-after", pause);
prop("pause rest", times(pause, 1, 2));
prop("cue-before cue-after", cue);
prop("cue", times(cue, 1, 2));

const pageSize = words("a5 a4 a3 b5 b4 jis-b5 jis-b4 letter legal ledger");
define(
  descriptors.page,
  "size",
  alt(
    "auto",
    times(lengthValue, 1, 2),
    reversible(pageSize, words("portrait landscape")),
  ),
);
define(
  descriptors.page,
  "page-orientation",
  words("upright rotate-left rotate-right"),
);
define(descriptors.page, "marks", alt("none", reversible("crop", "cross")));
define(descriptors.page, "bleed", alt("auto", lengthValue));
prop("page", alt("auto", custom));
prop("float-reference", words("inline column region page"));
prop("float-defer", alt("none", "last", integer));
prop("float-offset", distance);
prop(
  "float",
  alt(
    words(
      "left right none inline-start inline-end block-start block-end top bottom snap-block snap-inline snap-block() snap-inline() footnote",
    ),
    seq(words("inline-start inline-end"), words("block-start block-end")),
  ),
);
fn(
  "snap-block",
  seq(distance, opt(",", words("start end near block-start block-end"))),
);
fn(
  "snap-inline",
  seq(distance, opt(",", words("start end near inline-start inline-end"))),
);
prop(
  "clear",
  words("none left right both inline-start inline-end block-start block-end"),
);
prop(
  "break-before break-after",
  words(
    "auto avoid always avoid-page page left right recto verso avoid-column column avoid-region region all",
  ),
);
prop("break-inside", words("auto avoid avoid-page avoid-column avoid-region"));
prop(
  "page-break-before page-break-after",
  words("auto always avoid left right"),
);
prop("page-break-inside", words("auto avoid"));
prop("orphans widows", integer);
prop("box-decoration-break", words("slice clone"));
prop("margin-break", words("auto keep discard"));

const intrinsic = words(
  "stretch contain min-content max-content fit-content fit-content() calc-size()",
);
const anchorSize = "anchor-size()";
const boxSize = alt(distance, intrinsic, anchorSize);
const preferred = alt("auto", boxSize);
prop(
  "width height inline-size block-size min-width min-height min-inline-size min-block-size",
  preferred,
);
prop(
  "max-width max-height max-inline-size max-block-size",
  alt("none", boxSize),
);
fn("fit-content", distance);

const outside = words("block inline run-in");
const inside = words(
  "flow flow-root table flex grid grid-lanes ruby math layout()",
);
const listItem = alt(
  "list-item",
  seq("list-item", reversible(outside, words("flow flow-root"))),
  seq(reversible(outside, words("flow flow-root")), "list-item"),
  seq(outside, "list-item", words("flow flow-root")),
  seq(words("flow flow-root"), "list-item", outside),
);
prop(
  "display",
  alt(
    reversible(outside, inside),
    listItem,
    words(
      "none contents inline-block inline-table inline-flex inline-grid inline-grid-lanes inline-list-item inline-layout() table-row-group table-header-group table-footer-group table-row table-cell table-column-group table-column table-caption ruby-base ruby-text ruby-base-container ruby-text-container",
    ),
  ),
);
fn("layout inline-layout", custom);
prop("display-visibility", words("normal none"));
prop("min-size", times(preferred, 1, 2));
prop("max-size", times(alt("none", boxSize), 1, 2));
prop(
  "frame-sizing",
  words(
    "auto content-width content-height content-block-size content-inline-size",
  ),
);
prop(
  "min-intrinsic-sizing",
  alt("legacy", reversible("zero-if-scroll", "zero-if-extrinsic")),
);
prop("visibility", words("visible hidden force-hidden collapse"));
prop(
  "reading-flow",
  words(
    "normal source-order flex-visual flex-flow grid-rows grid-columns grid-order",
  ),
);
prop("reading-order", integer);
prop("box-sizing", words("border-box content-box"));
prop(
  "margin-trim",
  alt(
    "none",
    words("block inline"),
    plus(words("block-start block-end inline-start inline-end")),
  ),
);
const margin = alt(distance, "auto", anchorSize);
const inset = alt(margin, "anchor()");
const logical = (name, value) => {
  prop(name, times(value, 1, 4));
  prop(`${name}-inline ${name}-block`, times(value, 1, 2));
  prop(
    [
      "inline-start",
      "inline-end",
      "block-start",
      "block-end",
      "top",
      "right",
      "bottom",
      "left",
    ]
      .map((s) => `${name}-${s}`)
      .join(" "),
    value,
  );
};
logical("margin", margin);
logical("padding", distance);
logical("inset", inset);
prop("left top right bottom inset-front inset-back", inset);
const ratio = seq(number, opt("/", number));
prop("aspect-ratio", reversible("auto", ratio));
prop("interpolate-size", words("numeric-only allow-keywords"));
fn(
  "calc-size",
  seq(alt("any", "auto", intrinsic, anchorSize, "<sum>"), ",", "<sum>"),
);
const contained = seq(opt("auto"), alt("none", lengthValue));
prop(
  "contain-intrinsic-width contain-intrinsic-height contain-intrinsic-block-size contain-intrinsic-inline-size",
  contained,
);
prop("contain-intrinsic-size", times(contained, 1, 2));
prop("position", words("static relative absolute sticky fixed running()"));
prop("z-index", alt("auto", integer));
prop("overlay", words("none auto"));
const baseline = seq(opt(words("first last")), "baseline");
const safety = words("safe unsafe");
const alignPosition = words("center start end flex-start flex-end");
const alignSelfPosition = alt(alignPosition, words("self-start self-end"));
const contentAlignment = (p) =>
  alt(
    words("normal stretch space-between space-around space-evenly"),
    seq(opt(safety), p),
  );
const alignContent = alt(contentAlignment(alignPosition), baseline);
const justifyContent = contentAlignment(alt(alignPosition, "left", "right"));
const selfAlignment = (p) =>
  alt(
    words("normal stretch anchor-center dialog"),
    baseline,
    seq(opt(safety), p),
  );
const alignItems = selfAlignment(alignSelfPosition);
const justifyItems = alt(
  selfAlignment(alt(alignSelfPosition, "left", "right")),
  seq("legacy", opt(words("left right center"))),
  seq(words("left right center"), "legacy"),
);
const alignSelf = alt("auto", alignItems);
const justifySelf = alt(
  "auto",
  selfAlignment(alt(alignSelfPosition, "left", "right")),
);
const zItems = seq(opt(safety), words("normal front center back"));
const zSelf = alt("auto", zItems);
prop("align-content", alignContent);
prop("justify-content", justifyContent);
prop("place-content", seq(alignContent, opt(justifyContent)));
prop("align-items", alignItems);
prop("justify-items", justifyItems);
prop("place-items", seq(alignItems, opt(justifyItems, opt(zItems))));
prop("align-self", alignSelf);
prop("justify-self", justifySelf);
prop("place-self", seq(alignSelf, opt(justifySelf, opt(zSelf))));
const gap = alt("normal", distance);
prop("gap grid-gap", times(gap, 1, 2));
prop("row-gap column-gap grid-row-gap grid-column-gap", gap);
const dashed = "<dashed>";
prop("anchor-name", alt("none", list(dashed)));
prop("anchor-scope", alt(words("none all"), list(dashed)));
prop("position-anchor", alt(dashed, words("normal none auto match-parent")));
const anchorSide = alt(
  percent,
  words(
    "inside outside top left right bottom start end self-start self-end center",
  ),
);
fn(
  "anchor",
  seq(
    alt(seq(opt(dashed), anchorSide), seq(anchorSide, dashed)),
    opt(",", distance),
  ),
);
const anchorAxis = words("width height block inline self-block self-inline");
fn(
  "anchor-size",
  alt(opt(reversible(dashed, anchorAxis), opt(",", distance)), distance),
);
const areaSide = (names) =>
  words(
    `center span-all ${names
      .split(" ")
      .flatMap((n) => [n, `span-${n}`])
      .join(" ")}`,
  );
const area = alt(
  reversible(
    areaSide("left right x-start x-end self-x-start self-x-end"),
    areaSide("top bottom y-start y-end self-y-start self-y-end"),
  ),
  reversible(
    areaSide("block-start block-end self-block-start self-block-end"),
    areaSide("inline-start inline-end self-inline-start self-inline-end"),
  ),
  times(areaSide("start end self-start self-end"), 1, 2),
);
prop("position-area", alt("none", area));
const tactics = times(
  words("flip-block flip-inline flip-start flip-x flip-y"),
  1,
  3,
);
const fallbacks = alt("none", list(alt(reversible(dashed, tactics), area)));
const tryOrder = words(
  "normal most-width most-height most-block-size most-inline-size",
);
prop("position-try-fallbacks", fallbacks);
prop("position-try-order", tryOrder);
prop("position-try", seq(opt(tryOrder), fallbacks));
prop(
  "position-visibility",
  alt("always", plus(words("anchors-valid anchors-visible no-overflow"))),
);
prop("spatial", words("none page portal"));
prop("front-limit", alt("max", lengthValue));
prop("z-align-items", zItems);
prop("z-align-self", zSelf);
prop("position-context", words("container anchor"));
prop("environment-intensity", list(number));
const axis = alt(words("x y z"), times(number, 3));
const rotation = alt(seq(opt(axis), angle), seq(angle, axis));
prop("environment-rotate", list(rotation));

const flexDirection = words("row row-reverse column column-reverse");
const wrap = words("nowrap wrap wrap-reverse");
const basis = alt(preferred, "content");
prop("flex-direction", flexDirection);
prop("flex-wrap", wrap);
prop("flex-flow", reversible(flexDirection, wrap));
prop("flex-grow flex-shrink", number);
prop("flex-basis", basis);
prop("flex", alt("none", reversible(times(number, 1, 2), basis)));
prop("order", integer);
const breadth = alt(distance, words("auto min-content max-content"));
const trackBreadth = alt(breadth, "<flex>");
const track = alt(trackBreadth, "minmax()", "fit-content()");
const lineNames = "<brackets>";
const trackList = (t) => seq(opt(lineNames), plus(t, opt(lineNames)));
fn("minmax", seq(breadth, ",", trackBreadth));
fn("repeat", seq(alt(integer, "auto-fill", "auto-fit"), ",", trackList(track)));
fn("name-repeat", seq(alt(integer, "auto-fill"), ",", plus(lineNames)));
const tracks = alt(
  "none",
  trackList(alt(track, "repeat()")),
  seq("subgrid", many(alt(lineNames, "repeat()@name-repeat"))),
);
const areas = plus(opt(lineNames), string, opt(track), opt(lineNames));
const template = alt(
  "none",
  seq(tracks, "/", tracks),
  seq(areas, opt("/", tracks)),
);
const autoFlow = alt(
  "auto-flow",
  seq("auto-flow", "dense"),
  seq("dense", "auto-flow"),
);
prop("grid-template-columns grid-template-rows", tracks);
prop("grid-auto-columns grid-auto-rows", plus(track));
prop("grid-template-areas", alt("none", plus(string)));
prop("grid-template", template);
prop(
  "grid",
  alt(
    template,
    seq(tracks, "/", autoFlow, many(track)),
    seq(autoFlow, many(track), "/", tracks),
  ),
);
prop("grid-auto-flow", reversible(words("row column"), "dense"));
const gridLine = alt(
  "auto",
  reversible(integer, custom),
  seq("span", reversible(integer, custom)),
  seq(reversible(integer, custom), "span"),
  seq(integer, "span", custom),
  seq(custom, "span", integer),
);
prop("grid-column-start grid-column-end grid-row-start grid-row-end", gridLine);
prop("grid-row grid-column", seq(gridLine, opt("/", gridLine)));
prop("grid-area", seq(gridLine, times(seq("/", gridLine), 0, 3)));
const itemDirection = alt("auto", flexDirection);
const itemWrap = alt(
  "wrap-reverse",
  reversible(words("auto nowrap wrap"), words("normal reverse")),
);
const itemPack = alt("normal", reversible("dense", "balance"));
const tolerance = alt(gap, "infinite");
prop("flow-tolerance", tolerance);
prop("item-direction item-track", itemDirection);
prop("item-wrap item-cross", itemWrap);
prop("item-pack", itemPack);
prop("item-flow", plus(alt(itemDirection, itemWrap, itemPack, tolerance)));
const columnWidth = alt("auto", lengthValue);
const columnCount = alt("auto", integer);
prop("column-width", columnWidth);
prop("column-count", columnCount);
prop("columns", reversible(columnWidth, columnCount));
prop("column-span", alt("none", "auto", "all", integer));
prop("column-fill", words("auto balance balance-all"));
prop("table-layout", words("auto fixed"));
prop("border-collapse", words("collapse separate"));
prop("border-spacing", times(lengthValue, 1, 2));
prop(
  "caption-side",
  words("top bottom block-start block-end inline-start inline-end"),
);
prop("empty-cells", words("show hide"));

const edge = alt(
  "text",
  seq(
    words("text ideographic ideographic-ink cap ex"),
    opt(words("text ideographic ideographic-ink alphabetic")),
  ),
);
const trim = words("none trim-start trim-end trim-both");
prop("text-box-edge", alt("auto", edge));
prop("text-box-trim", trim);
prop("text-box", alt("normal", reversible(trim, edge)));
prop("line-fit-edge", alt("leading", edge));
prop("line-height-step", lengthValue);
prop("baseline-source", words("auto first last"));
prop("inline-sizing", words("normal stretch"));
prop(
  "box-snap",
  words("none block-start block-end center first-baseline last-baseline"),
);
prop("line-grid", words("match-parent create"));
prop("line-snap", words("none baseline contain"));
prop("block-step-size", alt("none", lengthValue));
prop("block-step-insert", words("margin-box padding-box content-box"));
prop("block-step-align", words("auto center start end"));
prop("block-step-round", words("up down nearest"));
prop(
  "block-step",
  plus(
    alt(
      lengthValue,
      words(
        "none margin-box padding-box content-box auto center start end up down nearest",
      ),
    ),
  ),
);
const baselineShift = alt(
  distance,
  words("baseline sub super top center bottom"),
);
const alignmentBaseline = words(
  "baseline text-bottom alphabetic ideographic middle central mathematical text-top bottom top before-edge text-before-edge after-edge text-after-edge auto hanging",
);
prop("alignment-baseline", alignmentBaseline);
prop("baseline-shift", baselineShift);
prop(
  "dominant-baseline",
  alt(alignmentBaseline, words("use-script no-change reset-size")),
);
prop(
  "vertical-align",
  unordered(words("first last"), alignmentBaseline, baselineShift),
);
prop(
  "initial-letter",
  alt("normal", seq(number, opt(alt(integer, "drop", "raise")))),
);
prop(
  "initial-letter-align",
  words("auto alphabetic ideographic hanging leading border-box"),
);
prop("initial-letter-wrap", words("none first all grid"));
prop("flow-into", alt("none", seq(custom, opt(words("element content")))));
prop("flow-from", alt("none", custom));
prop("region-fragment", words("auto break"));
prop("wrap-flow", words("auto both start end minimum maximum clear"));
prop("wrap-through", words("wrap none"));
const geometry = alt(visual, "margin-box");
const shape = words(
  "inset() rect() xywh() circle() ellipse() polygon() path() shape()",
);
const rounding = opt(
  "round",
  times(distance, 1, 4),
  opt("/", times(distance, 1, 4)),
);
fn("inset", seq(times(distance, 1, 4), rounding));
fn("xywh", seq(times(distance, 4), rounding));
fn(
  "rect",
  alt(
    seq(times(alt(distance, "auto"), 4), rounding),
    seq(alt(lengthValue, "auto"), times(seq(",", alt(lengthValue, "auto")), 3)),
  ),
);
const radius = alt(distance, words("closest-side farthest-side"));
fn("circle", seq(opt(radius), opt(atPosition)));
fn("ellipse", seq(opt(radius, radius), opt(atPosition)));
const fillRule = words("nonzero evenodd");
fn("polygon", seq(opt(fillRule, ","), list(seq(distance, distance))));
fn("path", seq(opt(fillRule, ","), string));
prop(
  "shape-outside",
  alt("none", image, reversible(shape, alt(box, "margin-box"))),
);
prop("shape-margin", distance);
prop("shape-image-threshold", fraction);
prop("clip-path", alt("none", url, reversible(shape, geometry)));
prop("clip", words("auto rect()"));
prop("border-shape", alt("none", times(reversible(shape, geometry), 1, 2)));

const turn = alt(angle, "<zero>");
const separated = (item, count) => seq(item, times(seq(",", item), count - 1));
fn("matrix", separated(number, 6));
fn("matrix3d", separated(number, 16));
fn("translate", seq(distance, opt(",", distance)));
fn("translatex translatey", distance);
fn("translatez", lengthValue);
fn("translate3d", seq(distance, ",", distance, ",", lengthValue));
fn("scale", seq(fraction, opt(",", fraction)));
fn("scalex scaley scalez", fraction);
fn("scale3d", separated(fraction, 3));
fn("rotate rotatex rotatey rotatez skewx skewy", turn);
fn("rotate3d", seq(separated(number, 3), ",", turn));
fn("skew", seq(turn, opt(",", turn)));
const perspective = alt("none", lengthValue);
fn("perspective", perspective);
const transforms = calls(
  "matrix matrix3d translate translatex translatey translatez translate3d scale scalex scaley scalez scale3d rotate rotatex rotatey rotatez rotate3d skew skewx skewy perspective",
);
prop("transform", alt("none", plus(transforms)));
const modal = alt("auto", lengthValue);
prop("portal-stage", seq(times(modal, 1, 4), opt("/", times(modal, 1, 2))));
prop(
  "portal-transform",
  alt(
    "none",
    plus(transforms),
    seq(many(transforms), "auto", many(transforms)),
  ),
);
prop(
  "portal-action",
  alt(
    "none",
    unordered(
      "orbit",
      "resize",
      alt("pan", plus(words("pan-inline pan-block pan-x pan-y pan-z"))),
    ),
  ),
);
prop("environment-map", alt("auto", "none", list(dashed)));
prop(
  "environment",
  alt("auto", "none", list(unordered(dashed, number, rotation))),
);
prop("transform-origin", seq(position, opt(lengthValue)));
prop("transform-style", words("flat preserve-3d"));
prop("transform-box", visual);
prop("perspective", perspective);
prop("perspective-origin", position);
prop("backface-visibility", words("visible hidden"));
prop("translate", alt("none", seq(distance, opt(distance, opt(lengthValue)))));
prop("rotate", alt("none", rotation));
prop("scale", alt("none", times(fraction, 1, 3)));
const raySize = words(
  "closest-side closest-corner farthest-side farthest-corner sides",
);
fn(
  "ray",
  seq(
    alt(
      seq(angle, opt(reversible(raySize, "contain"))),
      seq(reversible(raySize, "contain"), angle),
    ),
    opt(atPosition),
  ),
);
const path = alt("none", reversible(alt(shape, "ray()", url), visual));
const offsetAnchor = alt("auto", position);
const offsetPosition = alt("normal", offsetAnchor);
const offsetRotate = reversible(words("auto reverse"), angle);
prop("offset-path", path);
prop("offset-distance", distance);
prop("offset-anchor", offsetAnchor);
prop("offset-position", offsetPosition);
prop("offset-rotate", offsetRotate);
prop(
  "offset",
  seq(
    alt(
      offsetPosition,
      seq(opt(offsetPosition), path, opt(reversible(distance, offsetRotate))),
    ),
    opt("/", offsetAnchor),
  ),
);
prop("will-change", alt("auto", list(custom)));

const easing = words(
  "linear ease ease-in ease-out ease-in-out step-start step-end linear() cubic-bezier() steps()",
);
const linearStop = alt(
  seq(number, times(percent, 0, 2)),
  seq(times(percent, 1, 2), number),
);
fn("linear", seq(linearStop, plus(",", linearStop)));
fn("cubic-bezier", separated(number, 4));
fn(
  "steps",
  seq(
    integer,
    opt(",", words("jump-start jump-end jump-none jump-both start end")),
  ),
);
const iterations = alt("infinite", number);
const playState = words("running paused");
const animationDirection = words("normal reverse alternate alternate-reverse");
const fillMode = words("none forwards backwards both");
const animationName = alt(string, custom);
const composition = words("replace add accumulate");
const duration = alt("auto", time);
prop("animation-name", list(animationName));
prop("animation-duration", list(duration));
prop("animation-delay transition-delay transition-duration", list(time));
prop("animation-timing-function transition-timing-function", list(easing));
prop("animation-iteration-count", list(iterations));
prop("animation-direction", list(animationDirection));
prop("animation-fill-mode", list(fillMode));
prop("animation-play-state", list(playState));
prop("animation-composition", list(composition));
prop(
  "animation",
  list(
    unordered(
      duration,
      time,
      easing,
      iterations,
      animationDirection,
      fillMode,
      playState,
      animationName,
    ),
  ),
);
const transitionBehavior = words("normal allow-discrete");
prop("transition-behavior", list(transitionBehavior));
prop("transition-property", alt("none", list(custom)));
prop(
  "transition",
  list(unordered(custom, time, time, easing, transitionBehavior)),
);
prop("view-transition-name", words("none match-element <custom>"));
prop("view-transition-class", alt("none", plus(custom)));
prop("view-transition-group", words("normal contain nearest <custom>"));

const timelineAxis = words("block inline x y");
const timelineSource = words("root nearest self");
const timelineName = alt("none", dashed);
const timelineInset = times(alt("auto", distance), 1, 2);
fn("scroll pointer", opt(reversible(timelineAxis, timelineSource)));
fn("view", opt(reversible(timelineAxis, timelineInset)));
const timeline = alt(timelineName, words("auto scroll() view() pointer()"));
prop("animation-timeline", list(timeline));
prop("timeline-scope trigger-scope", alt("none", "all", list(dashed)));
prop(
  "scroll-timeline-name view-timeline-name pointer-timeline-name",
  list(timelineName),
);
prop(
  "scroll-timeline-axis view-timeline-axis pointer-timeline-axis",
  list(timelineAxis),
);
prop(
  "scroll-timeline pointer-timeline",
  list(seq(timelineName, opt(timelineAxis))),
);
prop(
  "view-timeline",
  list(seq(timelineName, opt(reversible(timelineAxis, timelineInset)))),
);
prop("view-timeline-inset", list(timelineInset));
const rangeName = words(
  "cover contain entry exit entry-crossing exit-crossing fill fit",
);
const rangeEdge = alt("normal", distance, seq(rangeName, opt(distance)));
const rangePair = times(rangeEdge, 1, 2);
prop("animation-range timeline-trigger-activation-range", list(rangePair));
prop(
  "animation-range-start animation-range-end timeline-trigger-activation-range-start timeline-trigger-activation-range-end",
  list(rangeEdge),
);
prop(
  "animation-range-center",
  list(alt("normal", distance, seq(words("source target"), opt(distance)))),
);
const animationAction = words(
  "none play play-once play-forwards play-backwards pause reset replay",
);
prop(
  "animation-trigger",
  list(alt("none", plus(dashed, plus(animationAction)))),
);
const activeEdge = alt("auto", rangeEdge);
const triggerSource = alt(
  "none",
  "auto",
  plus(alt(dashed, calls("scroll view pointer"))),
);
prop("timeline-trigger-name", alt("none", list(dashed)));
prop("timeline-trigger-source", list(triggerSource));
prop("timeline-trigger-active-range", list(times(activeEdge, 1, 2)));
prop(
  "timeline-trigger-active-range-start timeline-trigger-active-range-end",
  list(activeEdge),
);
prop(
  "timeline-trigger",
  list(
    seq(
      timelineName,
      opt(triggerSource),
      opt(rangePair),
      opt("/", times(activeEdge, 1, 2)),
    ),
  ),
);

const overflow = words("visible hidden clip scroll auto overlay");
prop("overflow", times(overflow, 1, 2));
prop("overflow-x overflow-y overflow-block overflow-inline", overflow);
prop(
  "overflow-clip-margin overflow-clip-margin-top overflow-clip-margin-bottom overflow-clip-margin-right overflow-clip-margin-left overflow-clip-margin-block overflow-clip-margin-inline overflow-clip-margin-block-start overflow-clip-margin-block-end overflow-clip-margin-inline-start overflow-clip-margin-inline-end",
  reversible(box, lengthValue),
);
prop(
  "text-overflow",
  times(alt(words("clip ellipsis fade fade()"), string), 1, 2),
);
fn("fade", distance);
const ellipsis = alt("auto", "none", string);
prop("block-ellipsis", ellipsis);
prop("line-clamp", alt("none", seq(integer, opt(ellipsis))));
prop("max-lines -webkit-line-clamp", alt("none", integer));
prop(
  "continue",
  words("auto discard -webkit-discard overflow paginate fragments"),
);
prop("scroll-marker-group", words("none before after"));
const overscroll = words("auto contain none");
prop("overscroll-behavior", times(overscroll, 1, 2));
prop(
  "overscroll-behavior-x overscroll-behavior-y overscroll-behavior-inline overscroll-behavior-block",
  overscroll,
);
prop("scroll-behavior", words("auto smooth"));
prop(
  "scroll-snap-type",
  alt(
    "none",
    seq(alt(timelineAxis, "both"), opt(words("mandatory proximity"))),
  ),
);
prop("scroll-snap-align", times(words("none start end center"), 1, 2));
prop("scroll-snap-stop", words("normal always"));
logical("scroll-padding", alt("auto", distance));
logical("scroll-margin", lengthValue);
prop("overflow-anchor scroll-start-target", words("auto none"));
prop(
  "scrollbar-gutter",
  alt(
    "auto",
    reversible(
      "match-parent",
      alt(
        seq(words("stable always"), opt(reversible("both-edges", "force"))),
        seq(reversible("both-edges", "force"), words("stable always")),
      ),
    ),
  ),
);
prop("scrollbar-width", words("auto thin none"));
prop("scrollbar-color", alt("auto", seq(color, color)));

const cursor = words(
  "auto default none context-menu help pointer progress wait cell crosshair text vertical-text alias copy move no-drop not-allowed grab grabbing e-resize n-resize ne-resize nw-resize s-resize se-resize sw-resize w-resize ew-resize ns-resize nesw-resize nwse-resize col-resize row-resize all-scroll zoom-in zoom-out",
);
prop(
  "cursor",
  seq(many(alt(url, "image-set()"), opt(number, number), ","), cursor),
);
prop("resize", words("none both horizontal vertical block inline"));
prop("user-select", words("auto text none contain all"));
prop(
  "appearance",
  words(
    "none auto base base-select textfield menulist-button button checkbox listbox menulist meter progress-bar push-button radio searchfield slider-horizontal square-button textarea",
  ),
);
prop("caret-shape", words("auto bar block underscore"));
prop("caret-animation", words("auto manual"));
prop(
  "caret",
  unordered(alt("auto", color), words("auto bar block underscore"), "manual"),
);
prop(
  "pointer-events",
  words(
    "auto none visiblepainted visiblefill visiblestroke visible painted fill stroke all bounding-box",
  ),
);
prop("interactivity", words("auto inert"));
prop("spatial-navigation-contain", words("auto contain"));
prop("spatial-navigation-function", words("normal grid"));
prop("spatial-navigation-action", words("auto focus scroll"));
prop(
  "shape-inside",
  alt(words("auto outside-shape display"), image, reversible(shape, geometry)),
);
prop(
  "touch-action",
  alt(
    words("auto none manipulation"),
    unordered(
      words("pan-x pan-left pan-right"),
      words("pan-y pan-up pan-down"),
      "pinch-zoom",
    ),
  ),
);
prop("math-style", words("normal compact"));
prop("math-depth", alt(integer, "auto-add", "add()"));
fn("add", integer);
prop("math-shift", words("normal compact"));
prop("x y cx cy r", distance);
prop("rx ry", alt("auto", distance));
prop("d", words("none path()"));
prop("path-length", alt("none", lengthValue));
prop(
  "vector-effect",
  words("none non-scaling-stroke non-scaling-size non-rotation fixed-position"),
);
prop(
  "color-interpolation color-interpolation-filters",
  words("auto srgb linearrgb"),
);
prop(
  "shape-rendering",
  words("auto optimizespeed crispedges geometricprecision"),
);
prop(
  "text-rendering",
  words("auto optimizespeed optimizelegibility geometricprecision"),
);
prop("marker marker-start marker-mid marker-end", alt("none", url));

prop(
  "timeline-trigger-range",
  list(seq(rangePair, opt("/", times(activeEdge, 1, 2)))),
);
const eventKinds =
  "click dblclick pointerenter pointerleave pointerup pointerdown focusin focusout input change";
fn(eventKinds, seq());
fn("keypress", opt(string));
const events = plus(alt(calls(eventKinds), "keypress()"));
const eventSource = alt("none", seq(events, opt("/", events)));
prop("event-trigger-name", alt("none", list(dashed)));
prop("event-trigger-source", list(eventSource));
prop("event-trigger", alt("none", list(seq(dashed, eventSource))));
prop(
  "nav-up nav-right nav-down nav-left",
  alt("auto", seq(words("<hash> <hex>"), opt(alt("current", "root", string)))),
);
prop("interest-delay-start interest-delay-end", alt("normal", time));
prop("interest-delay", times(alt("normal", time), 1, 2));
prop(
  "slider-orientation",
  words("auto left-to-right right-to-left top-to-bottom bottom-to-top"),
);
prop("border-boundary", words("none parent display"));
define(descriptors.viewport, "viewport-fit", words("auto contain cover"));

const channels = {
  "calc-size": "size",
  rgb: "rgb",
  rgba: "rgb",
  hsl: "hsl",
  hsla: "hsl",
  hwb: "hwb",
  lab: "lab",
  oklab: "lab",
  lch: "lch",
  oklch: "lch",
  color: "rgbxyz",
  "device-cmyk": "cmyk",
};
function compile(start, states, channelNames) {
  const graph = [];
  function node() {
    graph.push([]);
    return graph.length - 1;
  }
  const end = node();
  function build(rule, to) {
    if (typeof rule === "string") {
      const from = node();
      graph[from].push([rule, to]);
      return from;
    }
    if (rule.kind === "unordered") {
      // Share continuations for the same remaining members of a CSS || group.
      const byRemaining = new Map();
      function subset(remaining) {
        if (!remaining) return to;
        if (byRemaining.has(remaining)) return byRemaining.get(remaining);
        const from = node();
        byRemaining.set(remaining, from);
        if (remaining !== all) graph[from].push(["", to]);
        for (let i = 0; i < rule.items.length; i++) {
          const bit = 1 << i;
          if (remaining & bit)
            graph[from].push([
              "",
              build(rule.items[i], subset(remaining ^ bit)),
            ]);
        }
        return from;
      }
      const all = (1 << rule.items.length) - 1;
      return subset(all);
    }
    if (rule.kind === "sequence")
      return rule.items.reduceRight((dest, item) => build(item, dest), to);
    const from = node();
    if (rule.kind === "repeat")
      graph[from].push(["", to], ["", build(rule.items[0], from)]);
    else for (const item of rule.items) graph[from].push(["", build(item, to)]);
    return from;
  }
  const known = new Map();
  function visit(nodes, relative = false) {
    const closure = new Set(nodes);
    const transitions = new Map();
    for (const id of closure)
      for (const [symbol, to] of graph[id]) {
        if (!symbol) closure.add(to);
        else {
          if (!transitions.has(symbol)) transitions.set(symbol, new Set());
          transitions.get(symbol).add(to);
        }
      }
    const key = `${Number(relative)}:${[...closure].sort((a, b) => a - b).join(",")}`;
    if (known.has(key)) return known.get(key);
    const state = states.length;
    known.set(key, state);
    states.push(null);
    const outgoing = [...transitions].map(([symbol, targets]) => [
      symbol,
      visit(targets, relative || Boolean(channelNames && symbol === "from")),
    ]);
    states[state] = {
      outgoing,
      accepts: Number(closure.has(end)),
      channels:
        (relative || channelNames === "size") && channelNames
          ? channelNames
          : null,
    };
    return state;
  }
  return visit([build(start, end)]);
}

// Merge states only when their accepted suffixes and calculation keywords agree.
function minimize(raw) {
  let partition = raw.map(() => 0);
  for (;;) {
    const ids = new Map();
    const next = raw.map((state) => {
      const { accepts, channels, outgoing } = state;
      const key = JSON.stringify([
        accepts,
        channels,
        outgoing.map(([name, to]) => [name, partition[to]]),
      ]);
      if (!ids.has(key)) ids.set(key, ids.size + 1);
      return ids.get(key);
    });
    if (next.every((id, i) => partition[i] === id)) return next;
    partition = next;
  }
}

export function valueTables(stylesheet) {
  const raw = new Array(1);
  const entriesByTable = new Map();
  const lines = [
    "#ifdef CSS_VALUE_TABLES",
    "#include <stddef.h>",
    "typedef struct {const char *name; unsigned short state;} ValueEntry;",
  ];
  const table = (key, items) => {
    lines.push(`static const ValueEntry ${key}[] = {`);
    for (const [name, state] of items)
      lines.push(`  {${JSON.stringify(name)}, ${state}},`);
    lines.push("};");
  };
  table(
    "color_names",
    "accentcolor accentcolortext activeborder activecaption activetext aliceblue antiquewhite appworkspace aqua aquamarine azure background beige bisque black blanchedalmond blue blueviolet brown burlywood buttonborder buttonface buttonhighlight buttonshadow buttontext cadetblue canvas canvastext captiontext chartreuse chocolate coral cornflowerblue cornsilk crimson currentcolor cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue field fieldtext firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray graytext green greenyellow grey highlight highlighttext honeydew hotpink inactiveborder inactivecaption inactivecaptiontext indianred indigo infobackground infotext ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen linktext magenta mark marktext maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred menu menutext midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown scrollbar seagreen seashell selecteditem selecteditemtext sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal thistle threeddarkshadow threedface threedhighlight threedlightshadow threedshadow tomato transparent turquoise violet visitedtext wheat white whitesmoke window windowframe windowtext yellow yellowgreen"
      .split(" ")
      .sort()
      .map((key) => [key, 1]),
  );
  const tables = { value_properties: properties, value_functions: functions };
  if (stylesheet)
    for (const [key, map] of Object.entries(descriptors))
      tables[`${key}_descriptors`] = map;
  for (const [name, rules] of Object.entries(tables)) {
    const cache = new Map();
    const entries = [];
    for (const key of [...rules.keys()].sort()) {
      const rule = rules.get(key);
      if (!cache.has(rule))
        cache.set(
          rule,
          compile(
            name === "value_properties" ? alt(cssWide, rule) : rule,
            raw,
            channels[key],
          ),
        );
      entries.push([key, cache.get(rule)]);
    }
    entriesByTable.set(name, entries);
  }
  const partition = minimize(raw);
  for (const [name, entries] of entriesByTable)
    table(
      name,
      entries.map(([key, index]) => [key, partition[index]]),
    );
  const edges = [];
  const states = [[0, 0, 1, 0]];
  for (let i = 1; i < raw.length; i++) {
    if (partition[i] < states.length) continue;
    const { outgoing, accepts, channels } = raw[i];
    states.push([
      edges.length,
      outgoing.length,
      accepts,
      channels ? JSON.stringify(channels) : 0,
    ]);
    for (const [name, to] of outgoing) edges.push([name, partition[to]]);
  }
  if (stylesheet) {
    lines.push(
      "typedef struct {enum Token token,begin; const ValueEntry *values; size_t count;} DescriptorTable;",
      "static const DescriptorTable descriptor_tables[] = {",
    );
    for (const kind of Object.keys(descriptors)) {
      const upper = kind.toUpperCase();
      const array = `${kind}_descriptors`;
      lines.push(
        `  {LEX_${upper}_DESCRIPTOR, BEGIN_${upper}, ${array}, sizeof(${array}) / sizeof(*${array})},`,
      );
    }
    lines.push("};");
  }
  if (states.length >= 32768 || edges.length > 0xffffffff)
    throw new Error("Value grammar exceeds table bounds");
  table("value_transitions", edges);
  lines.push(
    "typedef struct {unsigned first; unsigned short count, accepts; const char *channels;} ValueState;",
    "static const ValueState value_states[] = {",
    ...states.map((row) => `  {${row.join(", ")}},`),
    "};",
    "#endif",
  );
  return lines.join("\n");
}

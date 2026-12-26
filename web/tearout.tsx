// The order of these imports sets the cascade: Backpack's tokens declare the
// layer order, and the design's own tokens follow them.
import "@noonat/backpack/css/tokens.css";
import "@noonat/backpack/css/base.css";
import "@fontsource-variable/special-gothic/index.css";
import "@fontsource-variable/sometype-mono/index.css";
import "./src/theme.css";
import "./src/directions/tally/tally.css";
import { mount } from "@noonat/backpack/viewer";
import { stories } from "./src/stories.js";

mount(stories);

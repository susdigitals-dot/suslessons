// আইনি পাতা (Privacy, Terms, Refund, Disclosure) — লেখা HTML-এ, ব্যবসার তথ্য সেটিংস থেকে
import { getSettings } from "./data.js?v=202612311204";
import "./track.js?v=202612311204";
import { chrome, fillBiz } from "./ui.js?v=202612311204";

const settings = await getSettings();
chrome(settings);
fillBiz(settings);

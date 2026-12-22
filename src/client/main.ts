import "./fonts.css";
import "./style.css";
import { applySkin } from "./skin";
import { start } from "./app";

applySkin(document.documentElement);
start(document.getElementById("stage") as HTMLElement, document.getElementById("rot") as HTMLElement);

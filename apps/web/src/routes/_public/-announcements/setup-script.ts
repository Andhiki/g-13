import { DISMISSAL_RETENTION_MS, DISMISSED_ANNOUNCEMENTS_KEY } from "./dismissals";

/**
 * Runs right after the server-rendered banner, before the first paint. Cached HTML cannot know
 * what this visitor dismissed or what has since ended, so it hides those rows, then reserves
 * the height of the rest. The banner component takes over once React loads.
 */
export const bannerSetupScript = `(function(){var bar=document.currentScript.previousElementSibling,dismissed={},now=Date.now();try{dismissed=JSON.parse(localStorage.getItem("${DISMISSED_ANNOUNCEMENTS_KEY}"))||{}}catch(e){}bar.querySelectorAll("[data-announcement]").forEach(function(row){var end=row.dataset.endsAt;if(now-dismissed[row.dataset.announcement]<${DISMISSAL_RETENTION_MS}||(end&&end<=now))row.hidden=true});if(bar.offsetHeight)document.documentElement.style.setProperty("--app-banner-height",bar.getBoundingClientRect().height+"px")})()`;

// Anonymous usage counts through GoatCounter. Off while COUNTER is empty, and only ever on for the public site.
// Sends a fixed event name, once per visit. Never send anything the student entered.
const COUNTER="syakuiitbplanner",counted=new Set();
function count(name,title){if(!COUNTER||location.hostname!=="syakuma.github.io"||counted.has(name))return;counted.add(name);
 const i=new Image();i.referrerPolicy="no-referrer";i.src=`https://${COUNTER}.goatcounter.com/count?p=${encodeURIComponent(name)}&t=${encodeURIComponent(title)}${name[0]==="/"?"":"&e=true"}&rnd=${Math.random().toString(36).slice(2)}`}

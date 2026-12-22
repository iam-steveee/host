let lastView;
// Animate on navigation only, not after every save.
function enter(key,el){if(key!==lastView)el.classList.add('enter');lastView=key;return el}

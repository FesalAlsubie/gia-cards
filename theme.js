// Dark or light. The visitor's own choice counts first, then what the phone or PC is set to. This small file runs before the page is drawn, so the page never flashes white.
'use strict';
const Theme = (() => {
  const night = matchMedia('(prefers-color-scheme: dark)'), K = 'gia-theme', T = { dark: false, changed: null }; let own = ''; try { own = localStorage.getItem(K) || '' } catch (e) { }
  const set = () => { T.dark = own ? own === 'dark' : night.matches; document.documentElement.dataset.theme = T.dark ? 'dark' : 'light'; document.querySelector('meta[name=theme-color]').content = T.dark ? '#0D0F1C' : '#F3F5FD'; if (T.changed) T.changed() };
  T.flip = () => { own = T.dark ? 'light' : 'dark'; if ((own === 'dark') === night.matches) own = ''; try { own ? localStorage.setItem(K, own) : localStorage.removeItem(K) } catch (e) { } set() };      // back to the same as the phone = follow the phone again
  night.onchange = set; set(); return T;
})();

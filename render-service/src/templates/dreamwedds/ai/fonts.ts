// The fonts an AI story may use. Each is imported here so the bundler includes
// it, but only the three a script picks are loaded (fetched) for a render.
import {loadFont as loadCormorant} from '@remotion/google-fonts/CormorantGaramond';
import {loadFont as loadPlayfair} from '@remotion/google-fonts/PlayfairDisplay';
import {loadFont as loadCinzel} from '@remotion/google-fonts/Cinzel';
import {loadFont as loadEBGaramond} from '@remotion/google-fonts/EBGaramond';
import {loadFont as loadLora} from '@remotion/google-fonts/Lora';
import {loadFont as loadItaliana} from '@remotion/google-fonts/Italiana';
import {loadFont as loadBodoni} from '@remotion/google-fonts/BodoniModa';
import {loadFont as loadMarcellus} from '@remotion/google-fonts/Marcellus';
import {loadFont as loadPrata} from '@remotion/google-fonts/Prata';
import {loadFont as loadYeseva} from '@remotion/google-fonts/YesevaOne';
import {loadFont as loadGreatVibes} from '@remotion/google-fonts/GreatVibes';
import {loadFont as loadAllura} from '@remotion/google-fonts/Allura';
import {loadFont as loadParisienne} from '@remotion/google-fonts/Parisienne';
import {loadFont as loadPinyon} from '@remotion/google-fonts/PinyonScript';
import {loadFont as loadTangerine} from '@remotion/google-fonts/Tangerine';
import {loadFont as loadMontserrat} from '@remotion/google-fonts/Montserrat';
import {loadFont as loadJosefin} from '@remotion/google-fonts/JosefinSans';
import {loadFont as loadLato} from '@remotion/google-fonts/Lato';
import {loadFont as loadOutfit} from '@remotion/google-fonts/Outfit';
import {loadFont as loadRaleway} from '@remotion/google-fonts/Raleway';
import {loadFont as loadPoppins} from '@remotion/google-fonts/Poppins';

type Loader = () => {fontFamily: string};
const opts = {subsets: ['latin'] as ['latin']};

// Weights are limited to what the renderer uses, to keep downloads small.
const LOADERS: Record<string, Loader> = {
  'Cormorant Garamond': () => loadCormorant('normal', {...opts, weights: ['500', '600']}),
  'Playfair Display': () => loadPlayfair('normal', {...opts, weights: ['500', '600']}),
  'Cinzel': () => loadCinzel('normal', {...opts, weights: ['500', '600']}),
  'EB Garamond': () => loadEBGaramond('normal', {...opts, weights: ['500', '600']}),
  'Lora': () => loadLora('normal', {...opts, weights: ['500', '600']}),
  'Italiana': () => loadItaliana('normal', {...opts, weights: ['400']}),
  'Bodoni Moda': () => loadBodoni('normal', {...opts, weights: ['500', '600']}),
  'Marcellus': () => loadMarcellus('normal', {...opts, weights: ['400']}),
  'Prata': () => loadPrata('normal', {...opts, weights: ['400']}),
  'Yeseva One': () => loadYeseva('normal', {...opts, weights: ['400']}),
  'Great Vibes': () => loadGreatVibes('normal', {...opts, weights: ['400']}),
  'Allura': () => loadAllura('normal', {...opts, weights: ['400']}),
  'Parisienne': () => loadParisienne('normal', {...opts, weights: ['400']}),
  'Pinyon Script': () => loadPinyon('normal', {...opts, weights: ['400']}),
  'Tangerine': () => loadTangerine('normal', {...opts, weights: ['700']}),
  'Montserrat': () => loadMontserrat('normal', {...opts, weights: ['400', '600']}),
  'Josefin Sans': () => loadJosefin('normal', {...opts, weights: ['400', '600']}),
  'Lato': () => loadLato('normal', {...opts, weights: ['400', '700']}),
  'Outfit': () => loadOutfit('normal', {...opts, weights: ['400', '600']}),
  'Raleway': () => loadRaleway('normal', {...opts, weights: ['400', '600']}),
  'Poppins': () => loadPoppins('normal', {...opts, weights: ['400', '600']}),
};

const loaded = new Map<string, string>();

/** Loads a font from the allow-list (once) and returns its CSS family name. */
export const useStoryFont = (name: string, fallback: string): string => {
  const cached = loaded.get(name);
  if (cached) return `"${cached}", ${fallback}`;
  const loader = LOADERS[name];
  if (!loader) return fallback;
  const {fontFamily} = loader();
  loaded.set(name, fontFamily);
  return `"${fontFamily}", ${fallback}`;
};

export const STORY_FONT_NAMES = Object.keys(LOADERS);

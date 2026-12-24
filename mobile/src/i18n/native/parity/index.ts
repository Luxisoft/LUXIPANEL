// One file per area of the panel; `scripts/i18n-from-web.mjs` fills them from the web texts.
import frame from './frame.json';
import shell from './shell.json';
import settings from './settings.json';
import network from './network.json';
import files from './files.json';
import system from './system.json';
import mail from './mail.json';
import hosting from './hosting.json';
import services from './services.json';
import type { LocaleCode } from '../../locales';

export const parityTexts = { ...frame, ...shell, ...settings, ...network, ...files, ...system, ...mail, ...hosting, ...services } as Record<string, Record<LocaleCode, string>>;

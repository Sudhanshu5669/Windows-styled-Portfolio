import type { World } from '../cast';
import type { World as Name } from '../story';
import { deep } from './deep';
import { hell } from './hell';
import { ice } from './ice';
import { mud } from './mud';
import { rain } from './rain';
import { sand } from './sand';
import { space } from './space';
import { stone } from './stone';
import { storm } from './storm';

export const worlds: Readonly<Record<Name, World>> = { storm, mud, ice, deep, space, sand, stone, hell, rain };

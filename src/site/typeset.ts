/** Curls the straight quotes that are easy to type, so text can be written plainly in profile.ts. */
export const typeset = (text: string): string =>
  text
    .replace(/(^|[\s([{\u2014-])"/g, '$1\u201c')
    .replace(/"/g, '\u201d')
    .replace(/(^|[\s([{\u201c])'(?!\d0s)/g, '$1\u2018')
    .replace(/'/g, '\u2019');

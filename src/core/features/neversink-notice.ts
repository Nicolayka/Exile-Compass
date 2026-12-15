import originalLicense from '../../../assets/licenses/NeverSink-Filter-for-PoE2-LICENSE.txt?raw';
export const neverSinkLicense = originalLicense.trim();
export const neverSinkRepository = 'https://github.com/NeverSinkDev/NeverSink-Filter-for-PoE2';
const notice = ['NeverSink-Filter-for-PoE2 — third-party filter base', neverSinkRepository, '', neverSinkLicense]
  .join('\n').split(/\r?\n/u).map(line => '# ' + line).join('\n');
export function licensedNeverSinkFilter(text: string): string {
  return text.startsWith(notice) ? text : notice + '\n\n' + text;
}

import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import ts from 'typescript';
import { compileTemplate, parse } from '@vue/compiler-sfc';
import ru from '../../../locales/ru.json';
import en from '../../../locales/en.json';
import { moduleActions } from '../../../src/core/platform/hotkeys/modules';
import { settingsTabs } from '../../../src/renderer/settings-tabs';

const dictionaries: Record<string, Record<string, unknown>> = { ru, en };
const parameters = (value: unknown) => [...new Set(JSON.stringify(value).match(/\{\w+\}/g) ?? [])].sort();
function files(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? files(path) : /\.(ts|vue)$/.test(path) ? [path] : [];
  });
}
function literalKeys(node: ts.Node): string[] {
  if (ts.isStringLiteralLike(node)) return [node.text];
  if (ts.isConditionalExpression(node)) return [...literalKeys(node.whenTrue), ...literalKeys(node.whenFalse)];
  if (ts.isParenthesizedExpression(node)) return literalKeys(node.expression);
  // Concatenations are dynamic namespaces, checked separately below.
  return [];
}

describe('UI translations', () => {
  it('keeps both dictionaries complete, with valid values and matching placeholders', () => {
    expect(Object.keys(ru).sort()).toEqual(Object.keys(en).sort());
    for (const [language, dictionary] of Object.entries(dictionaries)) {
      for (const [key, value] of Object.entries(dictionary)) {
        const forms = typeof value === 'string' ? [value] : Object.values(value as Record<string, string>);
        if (typeof value !== 'string') expect(Object.keys(value as object).sort()).toEqual(['few', 'many', 'one', 'other']);
        for (const form of forms) {
          expect(form.trim(), `${language}: ${key}`).not.toBe('');
          expect(form, `${language}: ${key}`).not.toMatch(/^[a-z][\w-]*(?:\.[\w-]+)+$/);
        }
        expect(parameters(value), `${language}: ${key}`).toEqual(parameters(dictionaries.en![key]));
      }
    }
  });

  it('resolves literal and conditional translation keys throughout scripts and Vue templates', () => {
    const missing = new Set<string>();
    for (const file of files(resolve('src'))) {
      const source = readFileSync(file, 'utf8');
      const chunks = file.endsWith('.vue') ? (() => {
        const { descriptor } = parse(source);
        const template = descriptor.template ? compileTemplate({ source: descriptor.template.content, filename: file, id: 'audit', compilerOptions: { expressionPlugins: ['typescript'] } }).code : '';
        return [descriptor.script?.content ?? '', descriptor.scriptSetup?.content ?? '', template];
      })() : [source];
      for (const chunk of chunks) {
        const tree = ts.createSourceFile(file + '.ts', chunk, ts.ScriptTarget.Latest, true);
        function visit(node: ts.Node): void {
          if (ts.isCallExpression(node)) {
            const name = ts.isPropertyAccessExpression(node.expression) ? node.expression.name.text : node.expression.getText(tree);
            if (['t', 'guideLabel', 'campaignLabel'].includes(name) && node.arguments[0]) {
              for (const key of literalKeys(node.arguments[0])) {
                if (!(key in ru)) missing.add(`${file}: ${key}`);
              }
            }
          }
          ts.forEachChild(node, visit);
        }
        visit(tree);
      }
    }
    expect([...missing].sort()).toEqual([]);
  });

  it('resolves module, settings, utility-window and layout names built dynamically', () => {
    const keys = [
      ...moduleActions.map(action => `settings.module.${action}`),
      ...settingsTabs.map(tab => `settings.tab.${tab}`),
      ...['instilling', 'ritual', 'quick', 'history', 'gear', 'layouts', 'sales'].map(name => `${name}.title`),
      ...['price', 'market', 'comparison', 'offers', 'areaGuide', 'farmJournal', 'atlas', 'trial', 'chaos', 'crafting', 'inventory', 'favorites', 'history', 'gear', 'ritual', 'instilling', 'sales'].map(name => `layouts.panel.${name}`),
    ];
    for (const dictionary of Object.values(dictionaries)) {
      expect(keys.filter(key => !(key in dictionary))).toEqual([]);
    }
  });
});

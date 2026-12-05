import { parse as parseJavaScript } from 'acorn';
import { generate, lexer, parse as parseCss, walk as walkCss } from 'css-tree';
import { parseFragment } from 'parse5';

const obsoleteClasses = new Set([
    'home-text-link', 'home-stat-link', 'home-calculator-link', 'home-calculator-icon',
    'ui-contextual-link-plain', 'ui-link-arrow', 'home-overlay', 'home-detail-overlay',
    'home-detail-content', 'home-camp-content', 'home-detail-heading', 'home-class-section-icon',
    'home-runes-heading-icon', 'home-curio-icon', 'home-class-sprite', 'home-runes-sprite',
    'home-pets-sprite', 'home-detail-pair', 'home-detail-stack', 'home-detail-mode',
    'home-detail-section', 'home-detail-mining', 'home-camp-pair', 'home-camp-stack',
    'home-camp-section', 'home-runes-comparison', 'home-camp-flow', 'home-camp-step',
    'home-camp-centered', 'home-pets-flow', 'home-runes-progression', 'home-runes-transition',
    'home-runes-rarity', 'home-runes-arrow', 'home-detail-frequency-bar'
]);
const obsoleteNames = new Set([
    'iconInLink', 'panelVariant', 'showCalculatorIcon', 'trailingArrow', 'contextualLink',
    'renderCampDetail', 'renderOptimizeCampDetail', 'renderCurioDetail', 'renderPetsDetail',
    'renderRunesDetail', 'renderClassesDetail', 'renderDifficultiesDetail', 'renderCampPanel',
    'graphicArrow', 'factorArrow', 'renderRuneComparison', 'renderRuneProgression', 'renderTextLinks'
]);
const obsoleteTokens = new Set(['--home-detail-line', '--class-guide-inset', '--detail-heading-icon-size', '--detail-heading-gap']);

const primitiveOwners = [
    [/^ui-(?:contextual|stat|calculator)-link(?:$|-)/, 'shell/ui/controls.css'],
    [/^ui-guide-overlay(?:$|-)/, 'shell/ui/overlays.css'],
    [/^ui-(?:guide-(?:heading|subheading|sprite|panel|divider|pair|stack|section)|comparison-table)(?:$|-)/,
        'shell/ui/surfaces.css']
];
const guideFields = new Set([
    'title', 'blocks', 'articleClasses', 'visuals', 'sectionStack', 'stackComparisonOnMobile', 'showStatsUnavailable'
]);
const semanticTokenNames = /^(?:--rarity-(?:common|uncommon|rare|epic|legendary)|--guide-(?:positive|critical|divider)|--(?:bg-guide|bg-comparison-panel|tool-link-accent|link-accent|gold|gold-lt|text|hint))$/;
const formerSemanticColors = new Map([
    ['365746', '--diagram-positive-fill'], ['704344', '--diagram-critical-fill'],
    ['20392b', '--diagram-positive-text'], ['ffd1c8', '--diagram-critical-text'],
    ['e59a9a', '--guide-critical'], ['e5e5e5', '--rarity-common'], ['6fdc6f', '--rarity-uncommon'],
    ['5fb0ff', '--rarity-rare'], ['c27bff', '--rarity-epic'], ['bfc5cf', '--rarity-common'],
    ['c7a0f5', '--rarity-epic'], ['6ca9ff', '--rarity-rare']
]);

export function diagnostic(file, location, rule, problem, expected) {
    const { line = 1, column = 1 } = location ?? {};
    return { file, line, column, rule, message: problem, expected };
}

export function formatDiagnostics(issues) {
    return issues.map(({ file, line, column, rule, message, expected }) =>
        file + ':' + line + ':' + column + ' [' + rule + '] ' + message + ' Expected ' + expected + '.').join('\n');
}

function obsoleteClass(name) {
    return obsoleteClasses.has(name) || /^home-curio-rarity-(?:common|uncommon|rare|epic|legendary|0)$/.test(name);
}

function obsoleteReplacement(name) {
    if (name.includes('calculator')) return '.ui-calculator-link in shell/ui/controls.css';
    if (name.includes('stat-link')) return '.ui-stat-link in shell/ui/controls.css';
    if (name.includes('link')) return '.ui-contextual-link in shell/ui/controls.css';
    if (/overlay|detail-content|camp-content/.test(name)) return '.ui-guide-overlay in shell/ui/overlays.css';
    if (/sprite/.test(name)) return 'renderGuideSprite with .ui-guide-sprite';
    if (/heading|section-icon|curio-icon/.test(name)) return 'renderDetailHeading with .ui-guide-heading';
    if (/pair|comparison|mining/.test(name)) return '.ui-guide-pair and its shared layout variants';
    if (/stack/.test(name)) return '.ui-guide-stack and its shared layout variants';
    if (/mode/.test(name)) return 'renderDetailPanel with .ui-guide-panel';
    if (/section/.test(name)) return '.ui-guide-section';
    if (/rarity/.test(name)) return '.ui-rarity-* and the theme rarity tokens';
    if (/frequency-bar/.test(name)) return '.ui-bar';
    if (/arrow/.test(name)) return 'renderDiagramArrow with .ui-diagram-arrow-*';
    return 'the shared .ui-diagram-flow, .ui-diagram-step or .ui-diagram-centered primitive';
}

function primitiveOwner(name) {
    return primitiveOwners.find(([pattern]) => pattern.test(name))?.[1];
}

function parseStyle(source, context = 'stylesheet') {
    return parseCss(source, { context, positions: true, parseCustomProperty: true });
}

function inspectValue(value, visitor, skip = () => false) {
    if (skip(value)) return;
    visitor(value);
    if (value.type === 'Raw' && value.value.trim()) {
        const parsed = parseStyle(value.value, 'value');
        parsed.children?.forEach(child => {
            if (child.type !== 'Raw') inspectValue(child, visitor, skip);
        });
    }
    value.children?.forEach(child => inspectValue(child, visitor, skip));
}

function colorKey(value) {
    if (value.type === 'Hash') {
        const hex = value.value.toLowerCase();
        if (hex.length === 3 || hex.length === 4) return [...hex].map(digit => digit + digit).join('').replace(/^(.{6})ff$/, '$1');
        return hex.replace(/^(.{6})ff$/, '$1');
    }
    if (value.type !== 'Function' || !/^rgba?$/i.test(value.name)) return undefined;
    const model = generate(value);
    const rgb = model.match(/^rgba?\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})(?:\s*[,/]\s*1(?:\.0+)?)?\s*\)$/i);
    return rgb && rgb.slice(1).every(channel => Number(channel) <= 255)
        ? rgb.slice(1).map(channel => Number(channel).toString(16).padStart(2, '0')).join('')
        : undefined;
}

export function buildThemeContract(source) {
    const tokens = new Map();
    const semanticColors = new Map(formerSemanticColors);
    walkCss(parseStyle(source), {
        visit: 'Declaration',
        enter(node) {
            if (!node.property.startsWith('--')) return;
            const values = tokens.get(node.property) ?? [];
            values.push(node.value);
            tokens.set(node.property, values);
            if (semanticTokenNames.test(node.property)) {
                inspectValue(node.value, value => {
                    const key = colorKey(value);
                    if (key) semanticColors.set(key, node.property);
                });
            }
        }
    });
    return { tokens, semanticColors };
}

function pixelFont(value, property, tokens, seen = new Set()) {
    const parts = value.children?.toArray() ?? [value];
    for (const part of parts) {
        if (property === 'font' && part.type === 'Operator' && part.value === '/') break;
        let pixel = false;
        inspectValue(part, node => {
            if (node.type === 'Dimension' && node.unit.toLowerCase() === 'px') pixel = true;
            if (node.type === 'Function' && node.name.toLowerCase() === 'var') {
                const name = node.children.first?.name;
                if (!seen.has(name) && tokens.has(name)) {
                    const visited = new Set([...seen, name]);
                    if (tokens.get(name).some(item => pixelFont(item, property, tokens, visited))) pixel = true;
                }
            }
        });
        if (pixel) return true;
    }
    return false;
}

const minimumTextRem = 0.95;
const typographyToken = /^--(?:ui-(?:min-text-size|text-size|caption-size|diagram-text-size|guide-(?:title|heading|subheading|body|caption|value))|[\w-]*font-size)$/;

function numericBounds(node, parentMinimum) {
    const value = Number(node.value);
    if (!Number.isFinite(value)) return undefined;
    if (node.type === 'Number') return { low: value, high: value, unit: 'number' };
    if (node.type === 'Percentage') return {
        low: value * parentMinimum / 100, high: value === 0 ? 0 : Infinity, unit: 'length'
    };
    if (node.type !== 'Dimension') return undefined;
    const unit = node.unit.toLowerCase();
    if (unit === 'rem') return { low: value, high: value, unit: 'length' };
    if (unit === 'em') return { low: value * parentMinimum, high: value === 0 ? 0 : Infinity, unit: 'length' };
    return value >= 0 ? { low: 0, high: Infinity, unit: 'length' } : undefined;
}

function splitValues(nodes, delimiter = ',') {
    const groups = [[]];
    for (const node of nodes) {
        if (node.type === 'Operator' && node.value.trim() === delimiter) groups.push([]);
        else groups.at(-1).push(node);
    }
    return groups;
}

function combineBounds(left, operator, right) {
    if (!left || !right) return undefined;
    if (operator === '+' || operator === '-') {
        if (left.unit !== right.unit) return undefined;
        return operator === '+'
            ? { low: left.low + right.low, high: left.high + right.high, unit: left.unit }
            : { low: left.low - right.high, high: left.high - right.low, unit: left.unit };
    }
    if (operator === '/') {
        if (right.unit !== 'number' || right.low !== right.high || right.low <= 0) return undefined;
        return { low: left.low / right.low, high: left.high / right.low, unit: left.unit };
    }
    if (left.unit === 'number' && left.low === left.high && left.low > 0) {
        return { low: right.low * left.low, high: right.high * left.low, unit: right.unit };
    }
    if (right.unit === 'number' && right.low === right.high && right.low > 0) {
        return { low: left.low * right.low, high: left.high * right.low, unit: left.unit };
    }
    return undefined;
}

function fontBounds(nodes, property, tokens, seen = new Set(), parentMinimum = minimumTextRem) {
    const inheritSize = { low: parentMinimum, high: Infinity, unit: 'length' };
    const typography = part => {
        if (['Number', 'Dimension', 'Percentage'].includes(part.type)) return numericBounds(part, parentMinimum);
        if (part.type === 'Identifier') {
            const name = part.name.toLowerCase();
            return ['inherit', 'unset', 'revert', 'revert-layer', 'larger'].includes(name) ? inheritSize : undefined;
        }
        if (part.type === 'Raw') {
            const parsed = parseStyle(part.value, 'value').children.toArray();
            return parsed.some(node => node.type === 'Raw') ? undefined : fontBounds(parsed, property, tokens, seen, parentMinimum);
        }
        if (part.type === 'Value') return fontBounds(part.children.toArray(), property, tokens, seen, parentMinimum);
        if (part.type === 'Parentheses') return calculation(part.children.toArray());
        if (part.type !== 'Function') return undefined;
        const name = part.name.toLowerCase();
        const children = part.children.toArray();
        const args = splitValues(children);
        if (name === 'var') {
            const token = args[0][0]?.name;
            if (seen.has(token)) return undefined;
            const visited = new Set([...seen, token]);
            const choices = (tokens.get(token) ?? []).map(value => value.children?.toArray() ?? [value]);
            if (args[1]) choices.push(args[1]);
            const bounds = choices.map(choice => fontBounds(choice, property, tokens, visited, parentMinimum));
            return bounds.length && bounds.every(Boolean) && bounds.every(value => value.unit === bounds[0].unit)
                ? { low: Math.min(...bounds.map(value => value.low)), high: Math.max(...bounds.map(value => value.high)), unit: bounds[0].unit }
                : undefined;
        }
        if (name === 'calc') return calculation(children);
        const bounds = args.map(calculation);
        if (!bounds.length || bounds.some(bound => !bound || bound.unit !== bounds[0].unit)) return undefined;
        if (name === 'min' || name === 'max') {
            const select = name === 'min' ? Math.min : Math.max;
            return { low: select(...bounds.map(value => value.low)), high: select(...bounds.map(value => value.high)), unit: bounds[0].unit };
        }
        if (name === 'clamp' && bounds.length === 3) {
            const [min, preferred, max] = bounds;
            return { low: Math.max(min.low, Math.min(preferred.low, max.low)),
                high: Math.max(min.high, Math.min(preferred.high, max.high)), unit: min.unit };
        }
        return undefined;
    };

    function calculation(parts) {
        if (!parts.length) return undefined;
        let product = typography(parts[0]);
        let sum;
        let addition;
        for (let index = 1; index < parts.length; index += 2) {
            const operator = parts[index];
            if (!parts[index + 1] || operator.type !== 'Operator') return undefined;
            const operation = operator.value.trim();
            const right = typography(parts[index + 1]);
            if (operation === '*' || operation === '/') {
                product = combineBounds(product, operation, right);
            } else if (operation === '+' || operation === '-') {
                sum = addition ? combineBounds(sum, addition, product) : product;
                addition = operation;
                product = right;
            } else return undefined;
            if (!product) return undefined;
        }
        return addition ? combineBounds(sum, addition, product) : product;
    }

    if (property === 'font') {
        if (nodes.length === 1) return typography(nodes[0]);
        for (const part of nodes) {
            if (part.type === 'Operator' && part.value.trim() === '/') break;
            if (['Dimension', 'Percentage', 'Function'].includes(part.type)) return typography(part);
            if (part.type === 'Identifier' && /^(?:xx-small|x-small|small|medium|large|x-large|xx-large|xxx-large|smaller|larger)$/.test(part.name)) {
                return typography(part);
            }
        }
        return undefined;
    }
    return calculation(nodes);
}

function minimumFont(value, property, tokens, floor = minimumTextRem) {
    const bounds = fontBounds(value.children?.toArray() ?? [value], property, tokens, new Set(), floor);
    return bounds?.unit === 'length' && bounds.low >= floor - 1e-9;
}

function scaleFactor(value) {
    if (value.type === 'Number') return Number(value.value);
    if (value.type === 'Percentage') return Number(value.value) / 100;
    if (value.type === 'Identifier' && /^(?:none|normal|auto|inherit|unset|revert|revert-layer)$/i.test(value.name)) return 1;
    return undefined;
}

function shrinksText(property, value) {
    const nodes = value.children?.toArray().filter(node => node.type !== 'Operator') ?? [value];
    if (/^(?:scale|zoom|(?:-webkit-)?text-size-adjust)$/.test(property)) {
        return nodes.some(node => !(scaleFactor(node) >= 1));
    }
    if (property === 'font-size-adjust') {
        return !nodes.every(node => node.type === 'Identifier' && /^(?:none|inherit|unset|revert|revert-layer)$/.test(node.name));
    }
    if (property !== 'transform') return false;
    return nodes.some(node => {
        if (node.type !== 'Function') return node.type !== 'Identifier' || node.name !== 'none';
        const name = node.name.toLowerCase();
        const factors = node.children.toArray().filter(child => child.type !== 'Operator').map(scaleFactor);
        if (/^scale(?:x|y|z|3d)?$/.test(name)) return factors.some(factor => !(Math.abs(factor) >= 1));
        if (name === 'matrix') return factors.length < 4 ||
            !(Math.hypot(factors[0], factors[1]) >= 1 && Math.hypot(factors[2], factors[3]) >= 1);
        if (name === 'matrix3d') return factors.length < 8 ||
            !(Math.hypot(...factors.slice(0, 3)) >= 1 && Math.hypot(...factors.slice(4, 7)) >= 1);
        return /^(?:perspective|var|skew(?:x|y)?|rotate(?:x|y|3d))$/.test(name);
    });
}

function declarations(root) {
    return root.children?.toArray().filter(node => node.type === 'Declaration') ?? [];
}

function semanticRole(classes, property) {
    const names = [...classes];
    const rarity = names.find(name => /^ui-rarity-(?:common|uncommon|rare|epic|legendary)$/.test(name));
    if (rarity) return '--' + rarity.slice(3);
    if (property.startsWith('--') && semanticTokenNames.test(property)) return property;
    if (names.some(name => /^(?:is-(?:positive|available|sufficient)|ui-guide-(?:positive|cell-positive))$/.test(name))) {
        return '--guide-positive';
    }
    if (names.some(name => /^(?:is-(?:negative|critical)|ui-guide-critical)$/.test(name))) return '--guide-critical';
    if (names.includes('is-unavailable')) return '--hint';
    return undefined;
}

function isLiteralColor(node) {
    if (node.type === 'Hash') return true;
    if (node.type === 'Identifier' && ['currentcolor', 'transparent'].includes(node.name.toLowerCase())) return false;
    return (node.type === 'Identifier' || node.type === 'Function') && Boolean(lexer.matchType('color', node).matched);
}

function checkDeclarations(items, file, issues, theme, locate, { tokenDefinitions = false, classes = [], pageRoot = false, fittedArt = false, nonGuideFieldLabels = false } = {}) {
    for (const item of items) {
        const property = item.property.toLowerCase();
        const location = locate(item.loc?.start);
        if (obsoleteTokens.has(property)) {
            issues.push(diagnostic(file, location, 'obsolete-ui', 'Obsolete token ' + property + '.', 'the shared guide token'));
        }
        const fontProperty = ['font-size', 'font'].includes(property) ? property
            : typographyToken.test(property) ? (property.startsWith('--ui-guide-') ? 'font' : 'font-size') : undefined;
        if (fontProperty) {
            if (pixelFont(item.value, fontProperty, theme.tokens)) {
                issues.push(diagnostic(file, location, 'font-px', property + ' resolves to a pixel font size.',
                    'rem or a rem-based typography token'));
            } else if (!(nonGuideFieldLabels && property === 'font-size')) {
                const floor = pageRoot && !property.startsWith('--') ? 1 : minimumTextRem;
                if (!minimumFont(item.value, fontProperty, theme.tokens, floor)) {
                    issues.push(diagnostic(file, location, 'font-min', property + ' can render text below ' + floor + 'rem.',
                        'a font size with a provable lower bound of ' + floor + 'rem'));
                }
            }
        }
        const opticalTransform = fittedArt && property === 'transform' &&
            generate(item.value) === 'scale(var(--guide-art-scale)) translate(var(--guide-art-x),var(--guide-art-y))';
        if (!opticalTransform && shrinksText(property, item.value)) {
            issues.push(diagnostic(file, location, 'font-scale', property + ' can shrink visible text.',
                'unscaled text of at least 0.95rem and independently positioned diagram geometry'));
        }
        if (tokenDefinitions && property.startsWith('--')) continue;
        if (!/(?:color|fill|stroke|background|border|shadow|outline|^--)/.test(property)) continue;
        const matches = new Set();
        const role = semanticRole(classes, property);
        inspectValue(item.value, value => {
            const token = role && isLiteralColor(value) ? role : theme.semanticColors.get(colorKey(value));
            if (token) matches.add(token);
        }, value => value.type === 'Function' && value.name.toLowerCase() === 'var');
        for (const token of matches) {
            issues.push(diagnostic(file, location, 'semantic-color', 'Hardcoded semantic color in ' + property + '.',
                'var(' + token + ') or the matching shared semantic class'));
        }
    }
}

function selectorClasses(node) {
    if (node.type === 'ClassSelector') return [node.name];
    if (node.type === 'AttributeSelector' && node.name.name === 'class' && ['=', '~='].includes(node.matcher)) {
        return (node.value?.value ?? node.value?.name ?? '').split(/\s+/);
    }
    return [];
}

function selectorDetails(selector) {
    const names = new Set();
    const tags = new Set();
    const collect = node => {
        selectorClasses(node).forEach(name => names.add(name));
        if (node.type === 'TypeSelector') tags.add(node.name.toLowerCase());
        if (node.type === 'PseudoClassSelector' && node.name === 'not') return;
        node.children?.forEach(collect);
    };
    collect(selector);
    return { names, tags };
}

function rootTarget(selector) {
    const nodes = selector.children?.toArray() ?? [];
    const lastCombinator = nodes.findLastIndex(node => node.type === 'Combinator');
    const target = nodes.slice(lastCombinator + 1);
    if (target.some(node => (node.type === 'TypeSelector' && node.name.toLowerCase() === 'html') ||
        (node.type === 'PseudoClassSelector' && node.name === 'root'))) return 'html';
    return target.some(node => node.type === 'TypeSelector' && node.name.toLowerCase() === 'body') ? 'body' : '';
}

function genericOverride(names, tags, items) {
    const guide = [...names].some(name => /^home-(?:detail(?:-|$)|overlay-content|[\w-]+-detail)/.test(name));
    if (!guide) return undefined;
    const properties = items.map(item => item.property);
    if (tags.has('a') && properties.some(property => /^(?:color|font|text-decoration|outline|border|background)/.test(property))) {
        return ['link styling', 'the shared link classes in shell/ui/controls.css'];
    }
    if (['h2', 'h3', 'h4'].some(tag => tags.has(tag)) && properties.some(property => /^(?:color|font|display|gap|align-items)/.test(property))) {
        return ['heading presentation', '.ui-guide-heading in shell/ui/surfaces.css'];
    }
    return undefined;
}

export function auditCss(file, source, theme) {
    const issues = [];
    const root = parseStyle(source);
    const tokens = new Map([...theme.tokens].map(([name, values]) => [name, [...values]]));
    walkCss(root, {
        visit: 'Declaration',
        enter(node) {
            if (!node.property.startsWith('--')) return;
            const values = tokens.get(node.property) ?? [];
            values.push(node.value);
            tokens.set(node.property, values);
        }
    });
    const checkedTheme = { ...theme, tokens };
    const shellStyles = file === 'shell/style.css';
    const themeFile = file === 'shell/app-theme.css';
    const locate = location => location;
    walkCss(root, {
        visit: 'Rule',
        enter(rule) {
            if (rule.prelude.type !== 'SelectorList') return;
            const items = declarations(rule.block);
            const selectors = rule.prelude.children.toArray().map(selector => ({ selector, ...selectorDetails(selector) }));
            const rootTargets = selectors.map(({ selector }) => rootTarget(selector));
            const fittedArt = file === 'shell/ui/surfaces.css' && selectors.every(({ selector }) =>
                /^(?:img|svg\.ui-diagram-arrow|svg\[data-home-atlas\])\[data-guide-art\]$/.test(generate(selector)));
            const nonGuideFieldLabels = file === 'shell/ui/controls.css' && selectors.every(({ selector }) =>
                /^\.(?:ui-field-label|engineering-field-label):not\(\.ui-guide-overlay \*\)$/.test(generate(selector)));
            let inScope = !shellStyles || rootTargets.some(Boolean);
            for (const { selector, names, tags } of selectors) {
                const location = selector.loc?.start;
                walkCss(selector, node => {
                    for (const name of selectorClasses(node).filter(obsoleteClass)) {
                        issues.push(diagnostic(file, node.loc?.start, 'obsolete-ui', 'Obsolete class .' + name + '.',
                            obsoleteReplacement(name)));
                    }
                });
                const homepageSelector = [...names].some(name => /^(?:home-|about-)/.test(name));
                inScope ||= homepageSelector || [...names].some(primitiveOwner);
                for (const name of names) {
                    const owner = primitiveOwner(name);
                    if (!owner || (owner === file && !homepageSelector)) continue;
                    // This existing selector scopes article copy color and does not change the stack layout.
                    if (name === 'ui-guide-stack-tight' && names.has('ui-guide') &&
                        items.every(item => item.property === '--guide-text')) continue;
                    issues.push(diagnostic(file, location, 'canonical-css', 'Selector overrides .' + name + '.',
                        'its implementation in ' + owner + ' or an owning feature layout selector'));
                }
                const guideContainer = [...names].some(name => /^ui-guide-(?:section|panel)(?:$|-)/.test(name));
                if (guideContainer && names.has('ui-guide-heading') &&
                    items.some(item => /^(?:margin|padding|inset|grid-template-columns|text-indent)(?:$|-)/.test(item.property))) {
                    issues.push(diagnostic(file, location, 'guide-alignment', 'Heading-dependent guide indentation.',
                        'section and panel content flush with the containing edge'));
                }
                if (homepageSelector) {
                    const implicit = genericOverride(names, tags, items);
                    if (implicit) issues.push(diagnostic(file, location, 'canonical-css', 'Selector overrides ' + implicit[0] + '.', implicit[1]));
                    if ([...names].some(name => /^(?:popover-header|mobile-drawer-header|shell-popover-title|shell-text-popover-body|mobile-drawer-body|ui-overlay-close)$/.test(name))) {
                        issues.push(diagnostic(file, location, 'canonical-css', 'Homepage selector overrides overlay chrome.',
                            '.ui-guide-overlay in shell/ui/overlays.css'));
                    }
                }
            }
            if (inScope) checkDeclarations(items, file, issues, checkedTheme, locate, {
                tokenDefinitions: themeFile,
                pageRoot: rootTargets.includes('html'),
                fittedArt,
                nonGuideFieldLabels,
                classes: selectors.flatMap(({ names }) => [...names])
            });
        }
    });
    return issues;
}

function positionFrom(base, relative) {
    return {
        line: base.line + relative.line - 1,
        column: relative.line === 1 ? base.column + relative.column - 1 : relative.column
    };
}

function inlineCss(source, file, issues, theme, base, classes = [], fittedArt = false) {
    const items = declarations(parseStyle(source, 'declarationList'));
    const locate = location => positionFrom(base, location);
    checkDeclarations(items, file, issues, theme, locate, { classes });
    const primitive = classes.find(primitiveOwner);
    if (!primitive) return;
    for (const item of items) {
        if (fittedArt && /^--guide-art-(?:scale|x|y)$/.test(item.property)) continue;
        const isDividerRow = primitive === 'ui-guide-divider' && classes.includes('ui-panel-with-icon');
        if (isDividerRow && ['align-items', 'gap', 'padding-block'].includes(item.property)) continue;
        if (/^(?:margin|inset|position|transform|translate|order|grid-area|align-self|justify-self)(?:$|-)/.test(item.property)) continue;
        issues.push(diagnostic(file, locate(item.loc.start), 'canonical-css',
            'Inline ' + item.property + ' overrides .' + primitive + '.',
            'its implementation in ' + primitiveOwner(primitive) + ' or an owning feature layout selector'));
    }
}

function walkHtml(node, visit) {
    if (node.tagName) visit(node);
    for (const child of node.childNodes ?? []) walkHtml(child, visit);
    if (node.content) walkHtml(node.content, visit);
}

export function auditMarkup(file, source, theme, {
    base = { line: 1, column: 1 }, allowArticle = true, allowDialog = true
} = {}) {
    const issues = [];
    walkHtml(parseFragment(source, { sourceCodeLocationInfo: true }), node => {
        const attributes = Object.fromEntries(node.attrs.map(({ name, value }) => [name, value]));
        const locate = name => {
            const loc = node.sourceCodeLocation?.attrs?.[name] ?? node.sourceCodeLocation;
            return positionFrom(base, { line: loc?.startLine ?? 1, column: loc?.startCol ?? 1 });
        };
        const classes = (attributes.class ?? '').split(/\s+/);
        for (const name of classes.filter(obsoleteClass)) {
            issues.push(diagnostic(file, locate('class'), 'obsolete-ui', 'Obsolete class ' + name + '.',
                obsoleteReplacement(name)));
        }
        if ((!allowArticle && node.tagName === 'article') ||
            (!allowDialog && (node.tagName === 'dialog' || attributes.role === 'dialog'))) {
            issues.push(diagnostic(file, locate('role'), 'guide-bypass', 'Independent ' + node.tagName + ' wrapper.',
                'renderDetailPanel and the shared openOverlay path with .ui-guide-overlay'));
        }
        const fittedArt = Object.hasOwn(attributes, 'data-guide-art') &&
            (node.tagName === 'img' || (node.tagName === 'svg' && (classes.includes('ui-diagram-arrow') || Object.hasOwn(attributes, 'data-home-atlas'))));
        if (attributes.style) inlineCss(attributes.style, file, issues, theme, locate('style'), classes, fittedArt);
        if (Object.hasOwn(attributes, 'data-guide-optical-fit')) {
            issues.push(diagnostic(file, locate('data-guide-optical-fit'), 'guide-icon-art', 'Fixed scaling ignores artwork bounds.',
                'shared measured sprite fitting via data-guide-art'));
        }
        if (classes.includes('ui-guide-heading') || classes.includes('shell-popover-title')) {
            const glyphText = element => (element.childNodes ?? []).some(child =>
                child.nodeName === '#text' && /^\s*(?:\p{Extended_Pictographic}|[\u25a0-\u25ff\u2190-\u2199\u2295\u03df\u2442])/u.test(child.value));
            let glyph = glyphText(node);
            walkHtml(node, child => {
                if (child.tagName === 'span' && child.attrs.some(attribute =>
                    attribute.name === 'aria-hidden' && attribute.value === 'true')) glyph ||= glyphText(child);
            });
            if (glyph) issues.push(diagnostic(file, locate('class'), 'guide-heading-icon', 'Decorative Unicode used as a heading icon.',
                'renderGuideVector or a shared game sprite'));
        }
        for (const property of ['font-size', 'font', 'fill', 'stroke', 'color']) {
            if (!(property in attributes)) continue;
            const value = attributes[property];
            if (property === 'font-size' && /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value.trim()) && Number(value) !== 0) {
                issues.push(diagnostic(file, locate(property), 'font-px', 'Unitless SVG font-size is measured in pixels.',
                    'a rem-based font-size attribute'));
            } else {
                inlineCss(property + ':' + value, file, issues, theme, locate(property), classes);
            }
        }
        if (node.namespaceURI === 'http://www.w3.org/2000/svg') {
            let containsText = false;
            walkHtml(node, child => { containsText ||= ['text', 'tspan', 'textPath'].includes(child.tagName); });
            if (containsText && fittedArt) {
                issues.push(diagnostic(file, locate('data-guide-art'), 'font-scale', 'Artwork fitting cannot be applied to SVG text.',
                    'separate unscaled labels and fitted artwork'));
            }
            if (containsText && attributes.transform) inlineCss('transform:' + attributes.transform, file, issues, theme, locate('transform'));
            if (containsText && node.tagName === 'svg' && attributes.viewBox) {
                issues.push(diagnostic(file, locate('viewBox'), 'font-scale', 'SVG viewport can scale text below its declared size.',
                    'unscaled labels outside the responsive viewBox'));
            }
            if (containsText && attributes.lengthAdjust?.toLowerCase() === 'spacingandglyphs') {
                issues.push(diagnostic(file, locate('lengthAdjust'), 'font-scale', 'SVG lengthAdjust can compress text glyphs.',
                    'unscaled text with natural glyph widths'));
            }
        }
        if (node.tagName === 'style') {
            const css = node.childNodes.map(child => child.value ?? '').join('');
            issues.push(...auditCss(file, css, theme).map(issue => ({
                ...issue, file, ...positionFrom(locate(), issue)
            })));
        }
    });
    return issues;
}

function parseModule(source) {
    return parseJavaScript(source, { ecmaVersion: 'latest', sourceType: 'module', locations: true });
}

export function guideDefinitionLocations(source) {
    const locations = new Map();
    walkJs(parseModule(source), node => {
        if (node.type === 'VariableDeclarator' && node.id.name === 'homepageDetails' &&
            node.init?.type === 'ObjectExpression') {
            for (const guide of node.init.properties) locations.set(propertyName(guide), jsPosition(guide));
        }
    });
    return locations;
}

function walkJs(node, visit, ancestors = []) {
    if (!node || typeof node.type !== 'string') return;
    visit(node, ancestors);
    for (const child of Object.values(node)) {
        if (Array.isArray(child)) child.forEach(item => walkJs(item, visit, [...ancestors, node]));
        else if (child?.type) walkJs(child, visit, [...ancestors, node]);
    }
}

function jsPosition(node) {
    return node?.loc ? { line: node.loc.start.line, column: node.loc.start.column + 1 } : undefined;
}

function staticText(node) {
    if (node?.type === 'Literal') return ['string', 'number'].includes(typeof node.value) ? String(node.value) : undefined;
    if (node?.type === 'TemplateLiteral') {
        return node.quasis.map((quasi, index) =>
            (quasi.value.cooked ?? quasi.value.raw) +
            (index < node.expressions.length ? (staticText(node.expressions[index]) ?? '0') : '')).join('');
    }
    if (node?.type === 'BinaryExpression' && node.operator === '+') {
        const left = staticText(node.left);
        const right = staticText(node.right);
        return left === undefined && right === undefined ? undefined : (left ?? '0') + (right ?? '0');
    }
    return undefined;
}

function propertyName(node) {
    return node?.computed ? staticText(node.key ?? node.property) : (node?.key ?? node?.property)?.name ??
        staticText(node?.key ?? node?.property);
}

function functionOwner(ancestors) {
    return ancestors.findLast(node => node.type === 'FunctionDeclaration')?.id.name;
}

function checkGuideDefinitions(file, node, issues) {
    if (node.init?.type !== 'ObjectExpression') {
        issues.push(diagnostic(file, jsPosition(node), 'guide-bypass', 'homepageDetails is not an object of guide definitions.',
            'a static object containing declarative blocks'));
        return;
    }
    for (const guide of node.init.properties) {
        if (guide.type !== 'Property' || guide.value.type !== 'ObjectExpression') {
            issues.push(diagnostic(file, jsPosition(guide), 'guide-bypass', 'Guide uses an opaque definition or spread.',
                'an explicit definition with blocks rendered by renderDetailBlock'));
            continue;
        }
        const id = propertyName(guide);
        const blocks = guide.value.properties.find(field => propertyName(field) === 'blocks');
        if (blocks?.value.type !== 'ArrayExpression' || !blocks.value.elements.length) {
            issues.push(diagnostic(file, jsPosition(guide), 'guide-path', id + ' has no declarative blocks.',
                'a non-empty blocks array rendered by renderDetailBlock'));
        }
        for (const field of guide.value.properties) {
            const name = propertyName(field);
            if (!guideFields.has(name) || (name === 'visuals' && field.value.type !== 'Identifier')) {
                issues.push(diagnostic(file, jsPosition(field), 'guide-bypass', id + ' defines an independent ' + (name ?? 'spread') + ' field.',
                    'declarative blocks and named diagram factories within the shared guide path'));
            }
        }
    }
}

export function auditJavaScript(file, source, theme) {
    const issues = [];
    const ast = parseModule(source);
    const about = file === 'shell/routes/aboutSection.js';
    const definitions = file === 'shell/routes/homepageContent.js';
    const declaresOverlay = new Set(['openOverlay']);
    walkJs(ast, node => {
        if (node.type === 'ImportSpecifier' && node.imported.name === 'openOverlay') declaresOverlay.add(node.local.name);
    });
    walkJs(ast, (node, ancestors) => {
        const location = jsPosition(node);
        const owner = functionOwner(ancestors);
        const oldCampArrow = file === 'shell/routes/homepageCamp.js' && node.name === 'arrow' &&
            (ancestors.at(-1)?.type === 'FunctionDeclaration' || ancestors.at(-1)?.callee === node);
        if (node.type === 'Identifier' && (obsoleteNames.has(node.name) || oldCampArrow)) {
            issues.push(diagnostic(file, location, 'obsolete-ui', 'Obsolete rendering identifier ' + node.name + '.',
                'renderDetailPanel, renderDetailBlock or the corresponding shared primitive'));
        }
        if (about && node.type === 'MemberExpression' && propertyName(node) === 'icon' &&
            node.object.type === 'MemberExpression' && propertyName(node.object) === 'detail') {
            issues.push(diagnostic(file, location, 'guide-title-icon', 'Popover title reads an independent guide icon.',
                'getGuideCardIconSource(entry.card.icon)'));
        }
        if (node.type === 'VariableDeclarator' && node.id.name === 'homepageDetails') checkGuideDefinitions(file, node, issues);
        if (node.type === 'ObjectExpression') {
            const fields = node.properties.map(propertyName);
            if (fields.includes('href') && fields.includes('plain')) {
                issues.push(diagnostic(file, location, 'obsolete-ui', 'Obsolete plain link presentation flag.',
                    'renderResourceLink with the canonical link class'));
            }
        }
        if (node.type === 'Property' && obsoleteNames.has(propertyName(node)) && node.key.type !== 'Identifier') {
            issues.push(diagnostic(file, location, 'obsolete-ui', 'Obsolete rendering field ' + propertyName(node) + '.',
                'declarative blocks and shared rendering'));
        }
        if (node.type === 'Property') {
            const name = propertyName(node);
            const value = staticText(node.value);
            if (value && ['style', 'cssText', 'fontSize', 'font-size', 'font'].includes(name)) {
                const declaration = ['style', 'cssText'].includes(name) ? value
                    : (name === 'fontSize' ? 'font-size' : name) + ':' + value;
                inlineCss(declaration, file, issues, theme, jsPosition(node.value));
            }
        }
        const parent = ancestors.at(-1);
        if (['TemplateLiteral', 'Literal', 'BinaryExpression'].includes(node.type) &&
            !(parent?.type === 'BinaryExpression' && parent.operator === '+')) {
            const value = staticText(node);
            if (value && /<[a-z]/i.test(value)) {
                issues.push(...auditMarkup(file, value, theme, {
                    base: location, allowArticle: about && ['renderDetailPanel', 'renderGoal', 'renderDetailedGoal'].includes(owner),
                    allowDialog: file === 'shell/ui/overlays.js'
                }));
            } else if (value) {
                for (const name of value.split(/[^\w-]+/).filter(obsoleteClass)) {
                    issues.push(diagnostic(file, location, 'obsolete-ui', 'Obsolete class ' + name + '.',
                        obsoleteReplacement(name)));
                }
            }
        }
        if (node.type === 'AssignmentExpression' && node.left.type === 'MemberExpression') {
            const name = propertyName(node.left);
            const value = staticText(node.right);
            if (value && ['fontSize', 'font', 'cssText', 'color', 'backgroundColor', 'fill', 'stroke', 'transform', 'scale', 'zoom', 'textSizeAdjust'].includes(name)) {
                inlineCss(name === 'cssText' ? value : name.replace(/[A-Z]/g, char => '-' + char.toLowerCase()) + ':' + value,
                    file, issues, theme, location);
            }
            const goalStats = owner === 'bindAboutSection' && node.left.object.name === 'node';
            if (['innerHTML', 'outerHTML'].includes(name) && (definitions || file === 'shell/routes/homepageCamp.js' ||
                (about && owner !== 'renderOverlayBody' && !goalStats))) {
                issues.push(diagnostic(file, location, 'guide-bypass', 'Independent HTML assignment for guide content.',
                    'renderOverlayBody calling renderDetailPanel and renderDetailBlock'));
            }
        }
        if (node.type !== 'CallExpression') return;
        const overlayCall = declaresOverlay.has(node.callee.name) ||
            (node.callee.type === 'MemberExpression' && propertyName(node.callee) === 'openOverlay');
        if (overlayCall && file.startsWith('shell/routes/')) {
            const panelClass = node.arguments[1]?.properties?.find(field => propertyName(field) === 'panelClass');
            if (!about || owner !== 'showEntry' || staticText(panelClass?.value) !== 'ui-guide-overlay') {
                issues.push(diagnostic(file, location, 'guide-bypass', 'Independent overlay controller or panel variant.',
                    'showEntry using openOverlay with panelClass ui-guide-overlay'));
            }
        }
        if (node.callee.type !== 'MemberExpression') return;
        const name = propertyName(node.callee);
        const [first, second] = node.arguments.map(staticText);
        if (['createElement', 'createElementNS'].includes(name) &&
            ['article', 'dialog'].includes(name === 'createElement' ? first : second) && file.startsWith('shell/routes/')) {
            issues.push(diagnostic(file, location, 'guide-bypass', 'Direct creation of a guide article or dialog.',
                'renderDetailPanel and the shared guide overlay'));
        }
        if (name === 'setProperty' && first && second) inlineCss(first + ':' + second, file, issues, theme, location);
        if (name === 'setAttribute' && ['style', 'font-size', 'fill', 'stroke', 'color', 'class', 'role', 'transform'].includes(first) && second) {
            const attribute = second.replaceAll('&', '&amp;').replaceAll('"', '&quot;');
            issues.push(...auditMarkup(file, '<svg ' + first + '="' + attribute + '"><text>Label</text></svg>', theme, {
                base: location, allowDialog: file === 'shell/ui/overlays.js'
            }));
        }
    });
    return issues;
}

export async function loadTracedGuideRenderer(source, url) {
    const edits = [];
    const names = new Set(['renderDetailPanel', 'renderDetailBlock']);
    let guideLocation;
    const quote = value => "'" + value.replaceAll("'", '%27') + "'";
    const ast = parseModule(source);
    walkJs(ast, node => {
        if (node.type === 'FunctionDeclaration' && node.id.name === 'renderHomepageDetailMarkup') {
            guideLocation = jsPosition(node);
        }
        if ((node.type === 'ImportDeclaration' || node.type === 'ImportExpression') && node.source?.type === 'Literal') {
            edits.push([node.source.start, node.source.end, quote(new URL(node.source.value, url).href)]);
        }
        if (node.type === 'MemberExpression' && node.object.type === 'MetaProperty' && propertyName(node) === 'url') {
            edits.push([node.start, node.end, quote(url.href)]);
        }
        if (node.type === 'FunctionDeclaration' && names.has(node.id.name)) {
            edits.push([node.body.start + 1, node.body.start + 1, 'guideTrace.' + node.id.name + '.push(arguments[0]);']);
        }
    });
    const instrumented = edits.sort((a, b) => b[0] - a[0])
        .reduce((result, [start, end, value]) => result.slice(0, start) + value + result.slice(end), source);
    const renderer = await import('data:text/javascript;base64,' +
        Buffer.from('export const guideTrace = {renderDetailPanel: [], renderDetailBlock: []};\n' + instrumented, 'utf8').toString('base64'));
    return { ...renderer, guideLocation };
}

export function auditGuideRendering(renderer, guides, definitions, file) {
    const issues = [];
    const { renderDetailPanel, renderDetailBlock } = renderer.guideTrace;
    for (const [id, guide] of Object.entries(guides)) {
        renderDetailPanel.length = 0;
        renderDetailBlock.length = 0;
        const markup = renderer.renderHomepageDetailMarkup(guide, definitions);
        if (renderDetailPanel[0] !== guide) {
            issues.push(diagnostic(file, renderer.guideLocation, 'guide-path', id + ' skips renderDetailPanel.',
                'renderDetailPanel to receive the guide definition before its nested panels'));
        }
        const checkBlocks = (blocks, path) => blocks.forEach((block, index) => {
            const location = path + '[' + index + ']';
            if (!renderDetailBlock.includes(block)) {
                issues.push(diagnostic(file, renderer.guideLocation, 'guide-path',
                    id + ' skips renderDetailBlock for ' + location + '.',
                    'each declared block to enter renderDetailBlock'));
            }
            if (block.parts) checkBlocks(block.parts, location + '.parts');
        });
        checkBlocks(guide.blocks ?? [], 'blocks');
        const nodes = parseFragment(markup).childNodes.filter(node => node.tagName);
        const articles = [];
        walkHtml({ childNodes: nodes }, node => { if (node.tagName === 'article') articles.push(node); });
        if (nodes.length !== 1 || articles.length !== 1 || nodes[0] !== articles[0]) {
            issues.push(diagnostic(file, renderer.guideLocation, 'guide-bypass', id + ' emits multiple or nested guide wrappers.',
                'one article from renderDetailPanel'));
        }
    }
    return issues;
}

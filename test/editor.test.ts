import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../src/editor';
import type { RadarCardEditor } from '../src/editor';
import { CustomWindow, HomeAssistant, LovelaceCardHelpers, RadarCardConfig } from '../src/types';
import { removedTags } from './ha-elements';

// Mock the localize function
vi.mock('../src/localize', () => ({
  localize: (hass: HomeAssistant, key: string): string => key.split('.').pop() || key,
}));

interface SwitchEl extends HTMLElement {
  checked: boolean;
}

function getSwitchByConfigValue(root: ShadowRoot, configValue: string): SwitchEl {
  const switches = Array.from(root.querySelectorAll('ha-switch')) as (HTMLElement & {
    configValue?: string;
  })[];
  const match = switches.find((s) => s.configValue === configValue);
  if (!match) {
    throw new Error(`No ha-switch found with configValue="${configValue}"`);
  }
  return match as SwitchEl;
}

function toggleSwitch(root: ShadowRoot, configValue: string, checked: boolean): void {
  const el = getSwitchByConfigValue(root, configValue);
  el.checked = checked;
  el.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
}

describe('RadarCardEditor', () => {
  let element: RadarCardEditor;
  let hass: HomeAssistant;

  beforeEach(() => {
    hass = {
      localize: (key: string) => key,
      entities: {},
      callWS: vi.fn(),
      states: {},
      language: 'en',
      locale: { language: 'en', number_format: 'comma_decimal', time_format: '12' },
      config: {
        latitude: 52.52,
        longitude: 13.4,
        elevation: 30,
        unit_system: { length: 'km' },
        time_zone: 'Europe/Berlin',
      },
    } as unknown as HomeAssistant;

    element = document.createElement('radar-card-editor') as RadarCardEditor;
    document.body.appendChild(element);
    element.hass = hass;
  });

  afterEach(() => {
    document.body.removeChild(element);
    vi.restoreAllMocks();
  });

  it('clears animation_duration when animation_enabled is turned off', async () => {
    element.setConfig({
      type: 'custom:radar-card',
      entities: ['device_tracker.test'],
      animation_enabled: true,
      animation_duration: 1234,
    });
    await element.updateComplete;

    const configChangedSpy = vi.fn();
    element.addEventListener('config-changed', configChangedSpy);

    toggleSwitch(element.shadowRoot!, 'animation_enabled', false);

    expect(configChangedSpy).toHaveBeenCalledTimes(1);
    const newConfig = (configChangedSpy.mock.calls[0][0] as CustomEvent).detail.config as RadarCardConfig;

    expect(newConfig.animation_enabled).toBe(false);
    expect(newConfig.animation_duration).toBeUndefined();
  });

  it('clears radar_max_distance when auto_radar_max_distance is turned back on', async () => {
    element.setConfig({
      type: 'custom:radar-card',
      entities: ['device_tracker.test'],
      auto_radar_max_distance: false,
      radar_max_distance: 75,
    });
    await element.updateComplete;

    const configChangedSpy = vi.fn();
    element.addEventListener('config-changed', configChangedSpy);

    toggleSwitch(element.shadowRoot!, 'auto_radar_max_distance', true);

    expect(configChangedSpy).toHaveBeenCalledTimes(1);
    const newConfig = (configChangedSpy.mock.calls[0][0] as CustomEvent).detail.config as RadarCardConfig;

    expect(newConfig.auto_radar_max_distance).toBeUndefined(); // true is the default, key removed
    expect(newConfig.radar_max_distance).toBeUndefined();
  });

  it('clears legend_position and legend_show_distance when show_legend is turned off', async () => {
    element.setConfig({
      type: 'custom:radar-card',
      entities: ['device_tracker.test'],
      legend_position: 'left',
      legend_show_distance: true,
    });
    await element.updateComplete;

    const configChangedSpy = vi.fn();
    element.addEventListener('config-changed', configChangedSpy);

    toggleSwitch(element.shadowRoot!, 'show_legend', false);

    expect(configChangedSpy).toHaveBeenCalledTimes(1);
    const newConfig = (configChangedSpy.mock.calls[0][0] as CustomEvent).detail.config as RadarCardConfig;

    expect(newConfig.show_legend).toBe(false);
    expect(newConfig.legend_position).toBeUndefined();
    expect(newConfig.legend_show_distance).toBeUndefined();
  });

  describe('Centre mode', () => {
    interface SelectSelectorEl extends HTMLElement {
      selector: { select: { mode: string; options: { value: string; label: string }[] } };
      value: string;
    }

    function centerModeSelector(): SelectSelectorEl {
      const el = element.shadowRoot!.querySelector<SelectSelectorEl>('ha-selector.center-mode');
      if (!el) throw new Error('No centre mode selector rendered');
      return el;
    }

    /** What `ha-selector` fires when a radio is picked: `value-changed` with the value. */
    function pick(value: string): RadarCardConfig {
      const spy = vi.fn();
      element.addEventListener('config-changed', spy);
      centerModeSelector().dispatchEvent(
        new CustomEvent('value-changed', { detail: { value }, bubbles: true, composed: true }),
      );
      element.removeEventListener('config-changed', spy);
      expect(spy).toHaveBeenCalledTimes(1);
      return (spy.mock.calls[0][0] as CustomEvent).detail.config as RadarCardConfig;
    }

    it('offers static and moving as a list select selector, so HA draws the radios', async () => {
      element.setConfig({ type: 'custom:radar-card', entities: [], location_zone_entity: 'zone.home' });
      await element.updateComplete;

      const selector = centerModeSelector();
      expect(selector.selector.select.mode).toBe('list');
      expect(selector.selector.select.options).toEqual([
        { value: 'static', label: 'static' },
        { value: 'moving', label: 'moving' },
      ]);
      expect(selector.value).toBe('static');
    });

    it('renders no element HA has removed from its frontend', async () => {
      element.setConfig({ type: 'custom:radar-card', entities: [] });
      await element.updateComplete;

      expect(removedTags(element.shadowRoot!)).toEqual([]);
    });

    it('switches to moving and drops the static settings', async () => {
      element.setConfig({ type: 'custom:radar-card', entities: [], location_zone_entity: 'zone.home' });
      await element.updateComplete;

      const newConfig = pick('moving');
      expect(newConfig.center_entity).toBe('');
      expect(newConfig).not.toHaveProperty('location_zone_entity');
      await element.updateComplete;
      expect(centerModeSelector().value).toBe('moving');
    });

    it('switches back to static and drops the centre entity', async () => {
      element.setConfig({ type: 'custom:radar-card', entities: [], center_entity: 'device_tracker.me' });
      await element.updateComplete;
      expect(centerModeSelector().value).toBe('moving');

      const newConfig = pick('static');
      expect(newConfig).not.toHaveProperty('center_entity');
      expect(newConfig.location_zone_entity).toBe('');
    });
  });

  describe('Clear all markers', () => {
    const KEY = 'radar-card-markers';
    const showConfirmationDialog = vi.fn();
    const clearButton = (): HTMLElement & { disabled: boolean } =>
      element.shadowRoot!.querySelector('.button-row ha-button')!;

    beforeEach(async () => {
      vi.spyOn(window as CustomWindow, 'loadCardHelpers').mockResolvedValue({
        showConfirmationDialog,
      } as unknown as LovelaceCardHelpers);
      localStorage.setItem(KEY, JSON.stringify([{ id: '1', name: 'A', latitude: 52.5, longitude: 13.4 }]));
      window.dispatchEvent(new StorageEvent('storage', { key: KEY }));
      element.setConfig({ type: 'custom:radar-card', entities: [], center_entity: 'person.me', enable_markers: true });
      await element.updateComplete;
    });

    afterEach(() => localStorage.removeItem(KEY));

    it.each([
      [false, 1],
      [true, 0],
    ])('asks first: answered %s leaves %i marker(s)', async (answer, left) => {
      showConfirmationDialog.mockResolvedValue(answer);
      expect(clearButton().disabled).toBe(false);
      clearButton().click();
      await vi.waitFor(() => expect(showConfirmationDialog).toHaveBeenCalled());
      await element.updateComplete;

      expect(JSON.parse(localStorage.getItem(KEY)!)).toHaveLength(left);
      expect(clearButton().disabled).toBe(left === 0);
    });
  });

  it('opens on a config with an empty list item under entities', async () => {
    element.setConfig({ type: 'custom:radar-card', entities: [null] as unknown as RadarCardConfig['entities'] });
    await element.updateComplete;
    expect(element.shadowRoot!.querySelectorAll('.entity-row')).toHaveLength(1);
  });

  it('says which card the animation test is for', async () => {
    const config = { type: 'custom:radar-card', entities: ['device_tracker.test'] };
    element.setConfig(config);
    await element.updateComplete;
    const spy = vi.fn();
    window.addEventListener('radar-card-test-animation', spy, { once: true });
    element.shadowRoot!.querySelector<HTMLElement>('.duration-with-test-button ha-button')!.click();
    expect((spy.mock.calls[0][0] as CustomEvent).detail).toEqual({ config });
  });

  describe('Duplicate resource registration', () => {
    it('should not throw when the editor module is evaluated a second time', async () => {
      vi.resetModules();
      await expect(import('../src/editor')).resolves.toBeDefined();
    });

    it('should keep the originally registered editor element after a second evaluation', async () => {
      const first = window.customElements.get('radar-card-editor');
      vi.resetModules();
      await import('../src/editor');

      expect(window.customElements.get('radar-card-editor')).toBe(first);
    });
  });

  describe('Keyboard operability', () => {
    const key = (el: Element, k: string): KeyboardEvent => {
      const ev = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true });
      el.dispatchEvent(ev);
      return ev;
    };

    beforeEach(async () => {
      element.setConfig({ type: 'custom:radar-card', entities: ['device_tracker.test'] });
      await element.updateComplete;
    });

    it('makes every help icon a focusable button that toggles its help on Enter and Space', async () => {
      const icons = Array.from(element.shadowRoot!.querySelectorAll('.help-icon'));
      expect(icons.length).toBeGreaterThan(0);
      for (const icon of icons) {
        expect(icon.getAttribute('role')).toBe('button');
        expect(icon.getAttribute('tabindex')).toBe('0');
        expect(icon.getAttribute('aria-label')).toBe('toggle_help');
        expect(icon.getAttribute('aria-expanded')).toBe('false');
      }

      const first = icons[0]!;
      expect(key(first, 'Tab').defaultPrevented).toBe(false);
      await element.updateComplete;
      expect(element.shadowRoot!.querySelectorAll('.help-text').length).toBe(0);

      expect(key(first, 'Enter').defaultPrevented).toBe(true);
      await element.updateComplete;
      expect(element.shadowRoot!.querySelectorAll('.help-text').length).toBe(1);
      expect(element.shadowRoot!.querySelectorAll('.help-icon')[0]!.getAttribute('aria-expanded')).toBe('true');

      key(element.shadowRoot!.querySelectorAll('.help-icon')[0]!, ' ');
      await element.updateComplete;
      expect(element.shadowRoot!.querySelectorAll('.help-text').length).toBe(0);
    });

    it('opens the color picker from the keyboard via the color preview', async () => {
      const preview = element.shadowRoot!.querySelector('.color-preview')!;
      expect(preview.getAttribute('role')).toBe('button');
      expect(preview.getAttribute('tabindex')).toBe('0');
      expect(preview.getAttribute('aria-expanded')).toBe('false');
      expect(element.shadowRoot!.querySelector('.color-picker-popup')).toBeNull();

      key(preview, 'Enter');
      await element.updateComplete;
      expect(element.shadowRoot!.querySelector('.color-picker-popup')).not.toBeNull();
      expect(element.shadowRoot!.querySelector('.color-preview')!.getAttribute('aria-expanded')).toBe('true');

      key(element.shadowRoot!.querySelector('.color-preview')!, ' ');
      await element.updateComplete;
      expect(element.shadowRoot!.querySelector('.color-picker-popup')).toBeNull();
    });
  });
});

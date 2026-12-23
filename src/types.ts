/**
 * An action as HA's `ui_action` selector writes it (`more-info`, `toggle`,
 * `navigate`, `url`, `perform-action`, `assist`, `none`, ...). The card never
 * interprets it: it hands it to the frontend in a `hass-action` event, so the
 * remaining keys (`perform_action`, `data`, `target`, `confirmation`, ...) pass
 * through untouched.
 */
export interface ActionConfig {
  action: string;
  [key: string]: unknown;
}

export type NumberFormat =
  'language' | 'system' | 'comma_decimal' | 'decimal_comma' | 'quote_decimal' | 'space_comma' | 'none';

export interface FrontendLocaleData {
  language: string;
  number_format: NumberFormat;
  time_format: '12' | '24' | 'system' | 'am_pm';
  // You can expand this with more properties if needed
}

// A basic representation of the Home Assistant object
export interface HomeAssistant {
  states: { [entity_id: string]: HassEntity };
  entities: { [entity_id: string]: HassEntityRegistryDisplayEntry };
  localize: (key: string, ...args: unknown[]) => string;
  language: string;
  locale: FrontendLocaleData;
  callWS: <T>(message: { type: string; [key: string]: unknown }) => Promise<T>;
  // HA 2026.4+. hacs.json requires newer, but a hass object that predates it must not break the card.
  formatEntityName?: (
    stateObj: HassEntity,
    name: string | EntityNameItem | EntityNameItem[] | undefined,
    options?: EntityNameOptions,
  ) => string;
  themes?: {
    darkMode?: boolean;
    [key: string]: unknown;
  };
  config: {
    latitude: number;
    longitude: number;
    elevation: number;
    unit_system: {
      length: string;
      [key: string]: unknown;
    };
    time_zone: string;
    [key: string]: unknown;
  };
  // You can expand this with more properties from the hass object if needed
}

// Mirrors the frontend's entity_name_config.ts, the shape hass.formatEntityName accepts.
export type EntityNameItem =
  { type: 'floor' | 'area' | 'parent_device' | 'device' | 'entity' } | { type: 'text'; text: string };

export interface EntityNameOptions {
  separator?: string;
}

// A basic representation of a Home Assistant entity state object
export interface HassEntity {
  entity_id: string;
  state: string;
  attributes: {
    friendly_name?: string;
    unit_of_measurement?: string;
    [key: string]: unknown;
  };
}

export interface HassEntityRegistryDisplayEntry {
  entity_id: string;
  display_precision?: number;
}

// A basic representation of a Lovelace card
export interface LovelaceCard extends HTMLElement {
  hass?: HomeAssistant;
  editMode?: boolean;
  setConfig(config: LovelaceCardConfig): void;
  getCardSize?(): number | Promise<number>;
}

// A basic representation of a Lovelace card configuration
export interface LovelaceCardConfig {
  type: string;
  [key: string]: unknown;
}

export interface LovelaceCardEditor extends HTMLElement {
  hass?: HomeAssistant;
  setConfig(config: LovelaceCardConfig): void;
}

/** What HA's `window.loadCardHelpers()` hands out, reduced to what the card uses. */
export interface LovelaceCardHelpers {
  createCardElement(config: LovelaceCardConfig): Promise<LovelaceCard>;
  showConfirmationDialog(
    element: HTMLElement,
    params: { title: string; text: string; confirmText: string; dismissText: string; destructive: boolean },
  ): Promise<boolean>;
}

export interface CustomWindow extends Window {
  loadCardHelpers?: () => Promise<LovelaceCardHelpers>;
}

export interface RadarCardEntityConfig {
  entity: string;
  name?: string;
  color?: string;
  tap_action?: ActionConfig;
}

export type LegendPosition = 'bottom' | 'right' | 'left';

export interface RadarCardConfig extends LovelaceCardConfig {
  title?: string;
  entities: (string | RadarCardEntityConfig)[];
  auto_radar_max_distance?: boolean;
  radar_max_distance?: number;
  grid_color?: string;
  font_color?: string;
  entity_color?: string;
  show_legend?: boolean;
  legend_position?: LegendPosition;
  legend_show_distance?: boolean;
  show_grid_labels?: boolean;
  show_avatars?: boolean;
  show_zones?: boolean;
  hide_at_home?: boolean;
  center_latitude?: number;
  center_longitude?: number;
  center_entity?: string;
  location_zone_entity?: string;
  enable_markers?: boolean;
  animation_enabled?: boolean;
  animation_duration?: number;
  moving_animation_enabled?: boolean;
  moving_animation_activities?: string[];
  moving_animation_attribute?: string;
}

export interface RadarMarker {
  id: string;
  latitude: number;
  longitude: number;
  name: string;
  icon?: string;
  color?: string;
  isEditing?: boolean;
}

export interface RadarZone {
  entity_id: string;
  name: string;
  distance: number;
  azimuth: number;
  radius: number;
  icon?: string;
  color?: string;
}

/** The parts of HA's Web Awesome `ha-dialog` (2026.3+) the card relies on. */
export interface HaDialog extends HTMLElement {
  headerTitle?: string;
  open: boolean;
}

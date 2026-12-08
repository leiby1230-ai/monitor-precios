-- Migración 002 · Esquema relacional de Monitor de Precios (PrecioAlerta · H10.2).
--
-- Crea las 6 tablas definidas en el diagrama Entidad-Relación (docs/PRD.md, sección 11):
--   1. stores        : tiendas en línea monitoreadas
--   2. products      : catálogo de productos en seguimiento (1:N desde stores)
--   3. price_history : serie temporal de lecturas de precio (1:N desde products)
--   4. alerts        : alertas por precio objetivo/umbral (1:N desde products)
--   5. tags          : etiquetas de clasificación para productos
--   6. product_tags  : tabla puente para la relación N:M entre products y tags

CREATE TABLE stores (
  id           integer     GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name         text        NOT NULL UNIQUE CHECK (char_length(trim(name)) BETWEEN 1 AND 120),
  domain       text        NOT NULL UNIQUE CHECK (char_length(trim(domain)) BETWEEN 3 AND 255),
  country_code text        NOT NULL DEFAULT 'US' CHECK (char_length(country_code) = 2 AND country_code = upper(country_code)),
  currency     text        NOT NULL DEFAULT 'USD' CHECK (char_length(currency) = 3 AND currency = upper(currency)),
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE products (
  id            integer        GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  store_id      integer        NOT NULL,
  name          text           NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 200),
  product_url   text           NOT NULL UNIQUE CHECK (product_url ~ '^https?://'),
  category      text           NOT NULL CHECK (char_length(trim(category)) BETWEEN 1 AND 80),
  current_price numeric(12, 2) NOT NULL CHECK (current_price > 0),
  created_at    timestamptz    NOT NULL DEFAULT now(),
  updated_at    timestamptz    NOT NULL DEFAULT now(),
  CONSTRAINT fk_products_store
    FOREIGN KEY (store_id) REFERENCES stores (id) ON DELETE RESTRICT
);

CREATE TABLE price_history (
  id          integer        GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  product_id  integer        NOT NULL,
  price       numeric(12, 2) NOT NULL CHECK (price > 0),
  recorded_at timestamptz    NOT NULL DEFAULT now(),
  CONSTRAINT fk_price_history_product
    FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE
);

CREATE TABLE alerts (
  id           integer        GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  product_id   integer        NOT NULL,
  user_email   text           NOT NULL CHECK (char_length(trim(user_email)) BETWEEN 5 AND 254 AND position('@' IN user_email) > 1),
  target_price numeric(12, 2) NOT NULL CHECK (target_price > 0),
  triggered    boolean        NOT NULL DEFAULT false,
  triggered_at timestamptz,
  created_at   timestamptz    NOT NULL DEFAULT now(),
  CONSTRAINT fk_alerts_product
    FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE,
  CONSTRAINT chk_alerts_triggered_consistency
    CHECK ((triggered = false AND triggered_at IS NULL) OR (triggered = true AND triggered_at IS NOT NULL))
);

CREATE TABLE tags (
  id         integer     GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name       text        NOT NULL UNIQUE CHECK (char_length(trim(name)) BETWEEN 1 AND 50),
  slug       text        NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  color      text        NOT NULL DEFAULT '#2563eb' CHECK (color ~ '^#[0-9a-fA-F]{6}$'),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE product_tags (
  product_id  integer     NOT NULL,
  tag_id      integer     NOT NULL,
  assigned_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_product_tags
    PRIMARY KEY (product_id, tag_id),
  CONSTRAINT fk_product_tags_product
    FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE,
  CONSTRAINT fk_product_tags_tag
    FOREIGN KEY (tag_id) REFERENCES tags (id) ON DELETE CASCADE
);

-- Índices para acelerar joins, series temporales y evaluación de alertas por umbral.
CREATE INDEX idx_products_store_id ON products (store_id);
CREATE INDEX idx_products_category ON products (category);
CREATE INDEX idx_price_history_product_recorded ON price_history (product_id, recorded_at DESC);
CREATE INDEX idx_alerts_product_triggered ON alerts (product_id, triggered);
CREATE INDEX idx_product_tags_tag_id ON product_tags (tag_id);

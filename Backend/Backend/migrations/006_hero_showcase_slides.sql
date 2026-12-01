CREATE TABLE IF NOT EXISTS hero_showcase_slides (
  id BIGSERIAL PRIMARY KEY,
  book_id BIGINT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  heading VARCHAR(200) NOT NULL,
  subheading VARCHAR(260) NULL,
  description VARCHAR(1000) NULL,
  cta_label VARCHAR(80) NOT NULL DEFAULT 'Explore This Book',
  theme VARCHAR(24) NOT NULL DEFAULT 'chola' CHECK (theme IN ('chola', 'world', 'kids')),
  sort_order SMALLINT NOT NULL CHECK (sort_order BETWEEN 1 AND 5),
  created_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT uq_hero_showcase_sort_order UNIQUE (sort_order)
);

CREATE INDEX IF NOT EXISTS ix_hero_showcase_book ON hero_showcase_slides (book_id);

INSERT INTO hero_showcase_slides (book_id, heading, subheading, description, cta_label, theme, sort_order)
SELECT
  b.id,
  v.heading,
  v.subheading,
  v.description,
  v.cta_label,
  v.theme,
  v.sort_order
FROM (
  VALUES
    (
      'ponniyin-selvan-volume-1',
      'Tamil Literature''s Greatest Saga',
      'IMPERIAL CHOLA EPIC · TAMIL CLASSIC',
      'The immortal historical epic of the Chola Dynasty — court intrigue, fearless valor of Vandiyathevan, and imperial majesty across five collector volumes.',
      'Explore This Book',
      'chola',
      1
    ),
    (
      'the-alchemist',
      'World Literature Rediscovered',
      'TRANSCONTINENTAL VOICES · BESTSELLER',
      'A timeless philosophical fable about following your Personal Legend, reading omens across deserts, and discovering the treasure within.',
      'Explore World Classic',
      'world',
      2
    ),
    (
      'thirukkural-commentary',
      'Timeless Wisdom in Verse',
      'SANGAM HERITAGE · BILINGUAL EDITION',
      'Classic couplets on virtue, wealth, and love rendered with crystal-clear Tamil and English commentary for modern readers.',
      'Read Thirukkural',
      'kids',
      3
    )
) AS v(slug, heading, subheading, description, cta_label, theme, sort_order)
JOIN books b ON b.slug = v.slug AND b.status = 'active'
ON CONFLICT (sort_order) DO NOTHING;

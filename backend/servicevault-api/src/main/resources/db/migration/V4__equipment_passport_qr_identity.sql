-- ServiceVault V4: Equipment Passport Persistent QR Identity

ALTER TABLE equipment ADD COLUMN IF NOT EXISTS qr_identity VARCHAR(64);

CREATE UNIQUE INDEX IF NOT EXISTS uk_equipment_qr_identity ON equipment(qr_identity);

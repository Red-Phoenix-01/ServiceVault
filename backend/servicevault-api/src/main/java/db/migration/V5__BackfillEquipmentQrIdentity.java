package db.migration;

import com.servicevault.service.QrIdentityGenerator;
import org.flywaydb.core.api.migration.BaseJavaMigration;
import org.flywaydb.core.api.migration.Context;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * Safely backfills cryptographically secure, unique QR identities for existing equipment records
 * and enforces NOT NULL once all rows are populated.
 */
public class V5__BackfillEquipmentQrIdentity extends BaseJavaMigration {

    @Override
    public void migrate(Context context) throws Exception {
        Connection conn = context.getConnection();
        Set<String> usedTokens = new HashSet<>();
        List<String> missingIds = new ArrayList<>();

        try (Statement stmt = conn.createStatement();
             ResultSet rs = stmt.executeQuery("SELECT id, qr_identity FROM equipment")) {
            while (rs.next()) {
                String id = rs.getString("id");
                String existing = rs.getString("qr_identity");
                if (existing == null || existing.isBlank()) {
                    missingIds.add(id);
                } else {
                    usedTokens.add(existing);
                }
            }
        }

        if (!missingIds.isEmpty()) {
            try (PreparedStatement update = conn.prepareStatement(
                    "UPDATE equipment SET qr_identity = ? WHERE id = ?")) {
                for (String id : missingIds) {
                    String token;
                    do {
                        token = QrIdentityGenerator.generate();
                    } while (!usedTokens.add(token));

                    update.setString(1, token);
                    update.setString(2, id);
                    update.addBatch();
                }
                update.executeBatch();
            }
        }

        try (Statement alter = conn.createStatement()) {
            alter.execute("ALTER TABLE equipment ALTER COLUMN qr_identity SET NOT NULL");
        }
    }
}

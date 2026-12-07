
package com.servicevault.config;

import com.servicevault.entity.*;
import com.servicevault.repository.*;

import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import java.util.*;

@Component
public class DemoDataSeeder implements CommandLineRunner {

    private final UserRepository userRepository;
    private final CauseRepository causeRepository;
    private final SymptomRepository symptomRepository;
    private final HistoricalCaseRepository historicalCaseRepository;
    private final TechnicianSolutionRepository solutionRepository;

    public DemoDataSeeder(
            UserRepository userRepository,
            CauseRepository causeRepository,
            SymptomRepository symptomRepository,
            HistoricalCaseRepository historicalCaseRepository,
            TechnicianSolutionRepository solutionRepository) {

        this.userRepository = userRepository;
        this.causeRepository = causeRepository;
        this.symptomRepository = symptomRepository;
        this.historicalCaseRepository = historicalCaseRepository;
        this.solutionRepository = solutionRepository;
    }

    @Override
    @Transactional
    public void run(String... args) {
        seedUsers();
        seedHistoricalCases();
        seedSolutions();

        System.out.println("======================================");
        System.out.println("SERVICEVAULT DEMO DATA SEEDED");
        System.out.println("Users: " + userRepository.count());
        System.out.println("Historical cases: " + historicalCaseRepository.count());
        System.out.println("Technician solutions: " + solutionRepository.count());
        System.out.println("======================================");
    }

    // -----------------------------------------
    // 1. DEMO USERS
    // -----------------------------------------

    private void seedUsers() {
        BCryptPasswordEncoder encoder = new BCryptPasswordEncoder();

        createUser(
                "user_tech", "Ravi Mehta",
                "tech@servicevault.com",
                User.Role.TECHNICIAN,
                "Field Technician", encoder
        );

        createUser(
                "user_senior", "Maya Rao",
                "senior@servicevault.com",
                User.Role.SENIOR,
                "Senior Technician", encoder
        );

        createUser(
                "user_manager", "Nikhil Shah",
                "manager@servicevault.com",
                User.Role.MANAGER,
                "Service Operations Manager", encoder
        );
    }

    private void createUser(
            String id,
            String name,
            String email,
            User.Role role,
            String title,
            BCryptPasswordEncoder encoder) {

        User user = userRepository.findById(id)
                .orElseGet(User::new);

        user.setId(id);
        user.setName(name);
        user.setEmail(email);
        user.setRole(role);
        user.setTitle(title);

        // Do not overwrite an existing password hash.
        if (user.getPasswordHash() == null ||
                user.getPasswordHash().isBlank()) {
            user.setPasswordHash(
                    encoder.encode("ServiceVault123!")
            );
        }

        userRepository.save(user);
    }

    // -----------------------------------------
    // 2. HISTORICAL CASES
    // -----------------------------------------

    private void seedHistoricalCases() {

        String[][] variants = {
            {"condenser-airflow",
             "Condenser airflow was restored after coil cleaning and clearance was corrected."},

            {"capacitor-degradation",
             "Measured capacitor below tolerance; replacement restored stable compressor starts."},

            {"refrigerant-issue",
             "Pressure and temperature split indicated a low charge; leak was repaired and system recharged."},

            {"outdoor-fan-failure",
             "Outdoor fan motor was intermittently stopping; fan wiring was repaired."},

            {"compressor-protection",
             "Thermal overload opened during high ambient conditions; compressor tested within limits after airflow repair."},

            {"evaporator-blockage",
             "Indoor filter and evaporator were cleaned; airflow and cooling returned."},

            {"drain-blockage",
             "Drain line was cleared and the pan dried; leakage stopped."},

            {"electrical-fault",
             "Loose terminal caused intermittent indoor power; connection was remade safely."},

            {"sensor-thermostat",
             "Room sensor reading was out of range; sensor replacement corrected cycling."},

            {"mounting-vibration",
             "Outdoor bracket and fan imbalance were corrected to remove vibration."}
        };

        String[] brands = {"LG", "Daikin", "Voltas", "Samsung"};
        String[] models = {"LS-Q18", "FTKM50", "183V", "AR18"};

        for (int i = 1; i <= 20; i++) {

            String[] variant = variants[(i - 1) % 10];

            Cause cause = causeRepository.findById(variant[0])
                    .orElseThrow(() ->
                            new IllegalStateException(
                                    "Missing cause: " + variant[0]
                            ));

            HistoricalCase historicalCase =
                    historicalCaseRepository.findById(
                            "case_seed_" + String.format("%02d", i)
                    ).orElseGet(HistoricalCase::new);

            historicalCase.setId(
                    "case_seed_" + String.format("%02d", i)
            );

            historicalCase.setEquipmentType("Split AC");
            historicalCase.setBrand(brands[(i - 1) % 4]);
            historicalCase.setModel(models[(i - 1) % 4]);
            historicalCase.setCause(cause);
            historicalCase.setDiagnosis(cause.getName());
            historicalCase.setResolution(variant[1]);
            historicalCase.setSuccessful(true);

            // Deterministic symptom selection.
            // Every third case receives three symptoms;
            // the remaining cases receive two.
            int symptomLimit = (i % 3 == 0) ? 3 : 2;

            List<Symptom> orderedSymptoms = cause.getSymptoms()
                    .stream()
                    .sorted(Comparator.comparing(Symptom::getId))
                    .toList();

            Set<Symptom> selectedSymptoms = new HashSet<>(
                    orderedSymptoms.stream()
                            .limit(symptomLimit)
                            .toList()
            );

            historicalCase.setSymptoms(selectedSymptoms);

            historicalCaseRepository.save(historicalCase);
        }
    }

    // -----------------------------------------
    // 3. TECHNICIAN SOLUTIONS
    // -----------------------------------------

    private void seedSolutions() {

        String[][] data = {
            {"sol_01", "condenser-airflow",
             "Clean condenser and confirm outdoor airflow before checking charge.",
             "Maya R.", "42", "18", "true"},

            {"sol_02", "capacitor-degradation",
             "Inspect capacitor under load; a borderline reading can fail after warm-up.",
             "Arjun P.", "31", "14", "true"},

            {"sol_03", "outdoor-fan-failure",
             "Check fan motor, fan capacitor, and heat-damaged terminals as one path.",
             "Nora K.", "27", "12", "true"},

            {"sol_04", "refrigerant-issue",
             "Confirm temperature split and leak indicators before adding refrigerant.",
             "Sam T.", "24", "11", "true"},

            {"sol_05", "evaporator-blockage",
             "Clean filter and evaporator, then verify drain pan slope.",
             "Leah M.", "19", "9", "true"},

            {"sol_06", "drain-blockage",
             "Flush the drain line and confirm free flow at the outlet.",
             "Ishan V.", "22", "13", "true"},

            {"sol_07", "electrical-fault",
             "Check supply and control terminals for heat marks or loose connections.",
             "Maya R.", "16", "7", "true"},

            {"sol_08", "sensor-thermostat",
             "Compare sensor resistance to ambient temperature before replacing the board.",
             "Arjun P.", "13", "6", "true"},

            {"sol_09", "compressor-protection",
             "Test compressor protection only after confirming airflow and current.",
             "Nora K.", "11", "4", "true"},

            {"sol_10", "mounting-vibration",
             "Re-seat the outdoor bracket and inspect fan balance for vibration.",
             "Sam T.", "9", "5", "true"},

            {"sol_11", "capacitor-degradation",
             "Record running current at start and after the first warm-up cycle.",
             "Leah M.", "8", "3", "false"},

            {"sol_12", "condenser-airflow",
             "Check coil cleanliness before recommending compressor replacement.",
             "Ishan V.", "7", "3", "false"}
        };

        for (String[] item : data) {

            TechnicianSolution solution =
                    solutionRepository.findById(item[0])
                            .orElseGet(TechnicianSolution::new);

            Cause cause = causeRepository.findById(item[1])
                    .orElseThrow(() ->
                            new IllegalStateException(
                                    "Missing cause: " + item[1]
                            ));

            solution.setId(item[0]);
            solution.setCause(cause);
            solution.setSolution(item[2]);
            solution.setAuthor(item[3]);
            solution.setUpvotes(Integer.parseInt(item[4]));
            solution.setSuccessfulResolutions(
                    Integer.parseInt(item[5])
            );

            boolean verified = Boolean.parseBoolean(item[6]);

            solution.setVerified(verified);
            solution.setEquipmentCategory("Split AC");

            solution.setTechnicianNotes(
                    "Use measured evidence and record the result " +
                    "before moving to the next path."
            );

            solution.setStatus(verified ? "verified" : "pending");

            solutionRepository.save(solution);
        }
    }
}

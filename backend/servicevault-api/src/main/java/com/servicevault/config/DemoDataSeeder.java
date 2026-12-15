package com.servicevault.config;

import com.servicevault.entity.*;
import com.servicevault.repository.*;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

@Component
@Order(2)
@Profile("!prod")
@ConditionalOnProperty(name = "servicevault.demo.seed-enabled", havingValue = "true", matchIfMissing = false)
public class DemoDataSeeder implements CommandLineRunner {

    private final UserRepository userRepository;
    private final CauseRepository causeRepository;
    private final HistoricalCaseRepository historicalCaseRepository;
    private final TechnicianSolutionRepository solutionRepository;
    private final KnowledgeArticleRepository articleRepository;
    private final EquipmentCategoryRepository categoryRepository;
    private final EquipmentRepository equipmentRepository;
    private final PasswordEncoder passwordEncoder;

    public DemoDataSeeder(
            UserRepository userRepository,
            CauseRepository causeRepository,
            HistoricalCaseRepository historicalCaseRepository,
            TechnicianSolutionRepository solutionRepository,
            KnowledgeArticleRepository articleRepository,
            EquipmentCategoryRepository categoryRepository,
            EquipmentRepository equipmentRepository,
            PasswordEncoder passwordEncoder) {

        this.userRepository = userRepository;
        this.causeRepository = causeRepository;
        this.historicalCaseRepository = historicalCaseRepository;
        this.solutionRepository = solutionRepository;
        this.articleRepository = articleRepository;
        this.categoryRepository = categoryRepository;
        this.equipmentRepository = equipmentRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(String... args) {
        User customer = seedUsers();
        seedDemoEquipment(customer);
        seedHistoricalCases();
        seedSolutions();
        seedKnowledgeArticles();

        System.out.println("======================================");
        System.out.println("SERVICEVAULT DEMO DATA SEEDED");
        System.out.println("Users: " + userRepository.count());
        System.out.println("Historical cases: " + historicalCaseRepository.count());
        System.out.println("Technician solutions: " + solutionRepository.count());
        System.out.println("Knowledge articles: " + articleRepository.count());
        System.out.println("======================================");
    }

    private User seedUsers() {
        User customer = createUser(
                "user_customer", "Asha Nair",
                "customer@servicevault.com",
                User.Role.CUSTOMER,
                "Equipment Owner"
        );

        createUser(
                "user_tech", "Ravi Mehta",
                "tech@servicevault.com",
                User.Role.TECHNICIAN,
                "Field Technician"
        );

        createUser(
                "user_senior", "Maya Rao",
                "senior@servicevault.com",
                User.Role.SENIOR,
                "Senior Technician"
        );

        createUser(
                "user_manager", "Nikhil Shah",
                "manager@servicevault.com",
                User.Role.MANAGER,
                "Service Operations Manager"
        );

        return customer;
    }

    private User createUser(
            String id,
            String name,
            String email,
            User.Role role,
            String title) {

        User user = userRepository.findById(id)
                .or(() -> userRepository.findByEmail(email))
                .orElseGet(User::new);

        if (user.getId() == null) {
            user.setId(id);
        }
        user.setName(name);
        user.setEmail(email);
        user.setRole(role);
        user.setTitle(title);
        user.setActive(true);

        if (user.getPasswordHash() == null || user.getPasswordHash().isBlank()) {
            user.setPasswordHash(passwordEncoder.encode("ServiceVault123!"));
        }

        return userRepository.save(user);
    }

    private void seedDemoEquipment(User customer) {
        if (equipmentRepository.countByOwnerId(customer.getId()) > 0) {
            return;
        }
        categoryRepository.findById("hvac").ifPresent(hvac -> {
            Equipment eq = new Equipment();
            eq.setId("equip_demo_ac_01");
            eq.setOwner(customer);
            eq.setCategory(hvac);
            eq.setEquipmentType("Split AC");
            eq.setBrand("LG");
            eq.setModel("LS-Q18");
            eq.setSerialNumber("LG-AC-2024-8841");
            eq.setInstallationDate("2024-04-15");
            eq.setWarrantyInfo("Compressor warranty active through 2029");
            eq.setLocation("Living Room - North Wall");
            eq.setDescription("1.5 Ton Dual Inverter Split AC");
            equipmentRepository.save(eq);
        });
    }

    private void seedHistoricalCases() {
        String[][] variants = {
            {"condenser-airflow", "Condenser airflow was restored after coil cleaning and clearance was corrected."},
            {"capacitor-degradation", "Measured capacitor below tolerance; replacement restored stable compressor starts."},
            {"refrigerant-issue", "Pressure and temperature split indicated a low charge; leak was repaired and system recharged."},
            {"outdoor-fan-failure", "Outdoor fan motor was intermittently stopping; fan wiring was repaired."},
            {"compressor-protection", "Thermal overload opened during high ambient conditions; compressor tested within limits after airflow repair."},
            {"evaporator-blockage", "Indoor filter and evaporator were cleaned; airflow and cooling returned."},
            {"drain-blockage", "Drain line was cleared and the pan dried; leakage stopped."},
            {"electrical-fault", "Loose terminal caused intermittent indoor power; connection was remade safely."},
            {"sensor-thermostat", "Room sensor reading was out of range; sensor replacement corrected cycling."},
            {"mounting-vibration", "Outdoor bracket and fan imbalance were corrected to remove vibration."}
        };

        String[] brands = {"LG", "Daikin", "Voltas", "Samsung"};
        String[] models = {"LS-Q18", "FTKM50", "183V", "AR18"};

        for (int i = 1; i <= 20; i++) {
            String[] variant = variants[(i - 1) % 10];
            Cause cause = causeRepository.findById(variant[0])
                    .orElseThrow(() -> new IllegalStateException("Missing cause: " + variant[0]));

            String caseId = "case_seed_" + String.format("%02d", i);
            HistoricalCase historicalCase = historicalCaseRepository.findById(caseId)
                    .orElseGet(HistoricalCase::new);

            historicalCase.setId(caseId);
            historicalCase.setCategoryId("hvac");
            historicalCase.setEquipmentType("Split AC");
            historicalCase.setBrand(brands[(i - 1) % 4]);
            historicalCase.setModel(models[(i - 1) % 4]);
            historicalCase.setCause(cause);
            historicalCase.setDiagnosis(cause.getName());
            historicalCase.setResolution(variant[1]);
            historicalCase.setSuccessful(true);

            int symptomLimit = (i % 3 == 0) ? 3 : 2;
            List<Symptom> orderedSymptoms = cause.getSymptoms().stream()
                    .sorted(Comparator.comparing(Symptom::getId))
                    .toList();
            Set<Symptom> selectedSymptoms = new HashSet<>(
                    orderedSymptoms.stream().limit(symptomLimit).toList()
            );
            historicalCase.setSymptoms(selectedSymptoms);
            historicalCaseRepository.save(historicalCase);
        }
    }

    private void seedSolutions() {
        String[][] data = {
            {"sol_01", "condenser-airflow", "Clean condenser and confirm outdoor airflow before checking charge.", "Maya R.", "42", "18", "true"},
            {"sol_02", "capacitor-degradation", "Inspect capacitor under load; a borderline reading can fail after warm-up.", "Arjun P.", "31", "14", "true"},
            {"sol_03", "outdoor-fan-failure", "Check fan motor, fan capacitor, and heat-damaged terminals as one path.", "Nora K.", "27", "12", "true"},
            {"sol_04", "refrigerant-issue", "Confirm temperature split and leak indicators before adding refrigerant.", "Sam T.", "24", "11", "true"},
            {"sol_05", "evaporator-blockage", "Clean filter and evaporator, then verify drain pan slope.", "Leah M.", "19", "9", "true"},
            {"sol_06", "drain-blockage", "Flush the drain line and confirm free flow at the outlet.", "Ishan V.", "22", "13", "true"},
            {"sol_07", "electrical-fault", "Check supply and control terminals for heat marks or loose connections.", "Maya R.", "16", "7", "true"},
            {"sol_08", "sensor-thermostat", "Compare sensor resistance to ambient temperature before replacing the board.", "Arjun P.", "13", "6", "true"},
            {"sol_09", "compressor-protection", "Test compressor protection only after confirming airflow and current.", "Nora K.", "11", "4", "true"},
            {"sol_10", "mounting-vibration", "Re-seat the outdoor bracket and inspect fan balance for vibration.", "Sam T.", "9", "5", "true"},
            {"sol_11", "capacitor-degradation", "Record running current at start and after the first warm-up cycle.", "Leah M.", "8", "3", "false"},
            {"sol_12", "condenser-airflow", "Check coil cleanliness before recommending compressor replacement.", "Ishan V.", "7", "3", "false"}
        };

        for (String[] item : data) {
            TechnicianSolution solution = solutionRepository.findById(item[0]).orElseGet(TechnicianSolution::new);
            Cause cause = causeRepository.findById(item[1])
                    .orElseThrow(() -> new IllegalStateException("Missing cause: " + item[1]));

            solution.setId(item[0]);
            solution.setCause(cause);
            solution.setSolution(item[2]);
            solution.setAuthor(item[3]);
            solution.setUpvotes(Integer.parseInt(item[4]));
            solution.setSuccessfulResolutions(Integer.parseInt(item[5]));
            boolean verified = Boolean.parseBoolean(item[6]);
            solution.setVerified(verified);
            solution.setVerificationStatus(verified ? "VERIFIED" : "PENDING");
            solution.setEquipmentCategory("Split AC");
            solution.setCategoryId("hvac");
            solution.setTechnicianNotes("Use measured evidence and record the result before moving to the next path.");
            solution.setStatus(verified ? "verified" : "pending");
            solutionRepository.save(solution);
        }
    }

    private void seedKnowledgeArticles() {
        List<String[]> articles = List.of(
            new String[]{"kb_01", "hvac", "Split AC Cooling Drops After 10 Minutes",
                "Diagnosing delayed cooling drop and outdoor thermal shutdowns.",
                "Inspect outdoor coil airflow, verify outdoor fan speed, and measure capacitor tolerance under load.",
                "Clean blocked condenser fins, clear obstructions within 60cm, and replace weak run capacitors.",
                "Disconnect mains power and discharge capacitors safely before touching electrical terminals.",
                "Split AC", "condenser-airflow"},
            new String[]{"kb_02", "refrigeration", "Frost-Free Refrigerator Warm Fresh Food Compartment",
                "Step-by-step intake when the freezer is cold or frosted while the lower cabinet warms.",
                "Check evaporator cover for frost buildup, verify rear condenser cleanliness, and inspect door gaskets.",
                "Defrost iced evaporator safely and verify defrost thermostat/heater continuity with a multimeter.",
                "Unplug appliance before removing interior evaporator panels.",
                "Double Door Refrigerator", "fridge-defrost-failure"},
            new String[]{"kb_03", "washing_machine", "Washing Machine Standing Water After Cycle",
                "Safe customer and technician checks for drainage stoppage.",
                "Inspect accessible front drain pump coin trap and check drain hose for kinks or elevated loops.",
                "Clear lint/coin obstruction from pump impeller housing and run a rinse-drain verification.",
                "Power off and place towels/pan under the drain trap before opening.",
                "Front Load Washer", "washer-drain-pump-block"},
            new String[]{"kb_04", "water_purifier", "RO Purifier Low Output & Taste Change",
                "Evaluating sediment filter saturation vs RO membrane fouling.",
                "Compare inlet vs outlet TDS and check flow out of sediment/carbon pre-filters.",
                "Replace saturated sediment/carbon cartridges on schedule; replace RO membrane if rejection drops.",
                "Shut off inlet water supply and depressurize housing before opening filter sumps.",
                "RO Water Purifier", "purifier-filter-fouling"},
            new String[]{"kb_05", "home_appliances", "Home Appliance Power & Drain Triage",
                "Safe first-line checks for dishwashers, water heaters, and microwave ovens.",
                "Confirm wall outlet power, inspect GFCI/MCB breaker state, and check accessible drain screens.",
                "Reset tripped thermal cutout where user-accessible; escalate sealed heating or high-voltage faults.",
                "Disconnect appliance from mains before inspecting internal wiring or heating elements.",
                "Dishwasher", "appliance-power-supply-drain"},
            new String[]{"kb_06", "electrical", "Electrical Panel, Inverter & Transformer Safety Intake",
                "Safety-first triage for tripping breakers, voltage drops, and panel heat.",
                "Record breaker trip pattern, unusual odor/arcing, and load connected at failure without opening live enclosures.",
                "Dispatch certified electrician for thermal imaging, torque verification, and insulation resistance testing.",
                "DANGER: Do not touch exposed busbars, energized panels, or transformer terminals. Maintain arc-flash clearance.",
                "Electrical Panels", ""},
            new String[]{"kb_07", "industrial", "Industrial Pump & Compressor Pressure Loss Check",
                "Structured triage for air/fluid pressure loss and thermal overload shutdowns.",
                "Inspect intake filter cleanliness, check pressure gauges, and listen for suction air leaks or relief valve venting.",
                "Clear intake filters, seal suction unions, and verify overload relay settings after lock-out/tag-out.",
                "Apply Lock-Out/Tag-Out (LOTO) and bleed pneumatic/hydraulic pressure completely before servicing.",
                "Compressors", "industrial-pressure-thermal"},
            new String[]{"kb_08", "it_electronics", "Router, Switch & Workstation Connectivity Triage",
                "Structured network and hardware intake for intermittent links and boot faults.",
                "Check link/activity LEDs, verify power adapter output, and isolate single-device vs upstream switch failure.",
                "Reseat patch cables, test with known-good port/PSU, and inspect thermal fans/dust buildup.",
                "Use ESD precautions when handling internal workstation or control-board components.",
                "Routers & Switches", ""}
        );

        for (String[] a : articles) {
            KnowledgeArticle article = articleRepository.findById(a[0]).orElseGet(KnowledgeArticle::new);
            article.setId(a[0]);
            article.setCategoryId(a[1]);
            article.setTitle(a[2]);
            article.setSummary(a[3]);
            article.setDiagnosticProcedure(a[4]);
            article.setRepairSolution(a[5]);
            article.setSafetyWarning(a[6]);
            article.setEquipmentType(a[7]);
            article.setCause(causeRepository.findById(a[8]).orElse(null));
            article.setStatus("PUBLISHED");
            articleRepository.save(article);
        }
    }
}

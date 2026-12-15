package com.servicevault.config;

import com.servicevault.entity.*;
import com.servicevault.repository.*;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

@Component
@Order(1)
public class DataSeeder implements CommandLineRunner {

    private final EquipmentCategoryRepository categoryRepository;
    private final SymptomRepository symptomRepository;
    private final CauseRepository causeRepository;
    private final DiagnosticCheckRepository checkRepository;

    public DataSeeder(
            EquipmentCategoryRepository categoryRepository,
            SymptomRepository symptomRepository,
            CauseRepository causeRepository,
            DiagnosticCheckRepository checkRepository) {
        this.categoryRepository = categoryRepository;
        this.symptomRepository = symptomRepository;
        this.causeRepository = causeRepository;
        this.checkRepository = checkRepository;
    }

    @Override
    @Transactional
    public void run(String... args) {
        seedCategories();
        Map<String, Symptom> symptoms = seedSymptoms();
        Map<String, Cause> causes = seedCauses(symptoms);
        seedChecks(causes);

        System.out.println("======================================");
        System.out.println("SERVICEVAULT CATALOG & KNOWLEDGE SEEDED");
        System.out.println("Categories: " + categoryRepository.count());
        System.out.println("Symptoms: " + symptomRepository.count());
        System.out.println("Causes: " + causeRepository.count());
        System.out.println("Checks: " + checkRepository.count());
        System.out.println("======================================");
    }

    private void seedCategories() {
        List<Object[]> cats = List.of(
            new Object[]{"hvac", "HVAC & Cooling", "Split ACs, window ACs, central air conditioning, commercial HVAC, and cooling equipment.", "air-conditioner", "FULL_STRUCTURED",
                "Full structured diagnostic engine with ranked causes, historical cases, and verified technician checks.",
                "[\"Split AC\",\"Window AC\",\"Central Air Conditioning\",\"Commercial HVAC\",\"Refrigeration\",\"Cooling Equipment\"]", 1},
            new Object[]{"home_appliances", "Home Appliances", "Refrigerators, washing machines, dishwashers, microwave ovens, water heaters, and household appliances.", "home-automation", "GUIDED_AI_ASSISTED",
                "Guided appliance troubleshooting with symptom intake, knowledge base retrieval, and technician escalation.",
                "[\"Refrigerators\",\"Washing Machines\",\"Dishwashers\",\"Microwave Ovens\",\"Water Heaters\",\"Water Purifiers\",\"Other Common Appliances\"]", 2},
            new Object[]{"electrical", "Electrical Systems", "Motors, wiring systems, electrical panels, transformers, power distribution, and control systems.", "flash-outline", "TRIAGE_ONLY",
                "Limited deterministic diagnostics — safety-first intake and AI-assisted triage. Electrical faults require a qualified technician.",
                "[\"Motors\",\"Wiring Systems\",\"Electrical Panels\",\"Transformers\",\"Power Distribution Equipment\",\"Electrical Control Systems\",\"Inverter / UPS\"]", 3},
            new Object[]{"industrial", "Industrial Equipment", "Pumps, compressors, generators, industrial machinery, production, and hydraulic/pneumatic systems.", "factory", "GUIDED_AI_ASSISTED",
                "Guided industrial triage with safety notices, field checklists, and technician escalation.",
                "[\"Pumps\",\"Compressors\",\"Generators\",\"Industrial Machinery\",\"Production Equipment\",\"Hydraulic & Pneumatic Systems\"]", 4},
            new Object[]{"it_electronics", "IT & Electronics", "Desktops, laptops, printers, networking equipment, routers, switches, and electronic controls.", "laptop", "TRIAGE_ONLY",
                "Limited deterministic diagnostics — structured symptom intake, AI-assisted troubleshooting, and escalation.",
                "[\"Desktop Computers\",\"Laptops\",\"Printers\",\"Networking Equipment\",\"Routers & Switches\",\"Electronic Control Devices\"]", 5},
            new Object[]{"refrigeration", "Refrigerators & Refrigeration", "Domestic refrigerators, deep freezers, and commercial chillers.", "fridge-outline", "GUIDED_AI_ASSISTED",
                "Guided category troubleshooting with refrigeration checks and AI-assisted symptom intake.",
                "[\"Double Door Refrigerator\",\"Single Door Refrigerator\",\"Side-by-Side Refrigerator\",\"Deep Freezer\",\"Commercial Chiller\"]", 6},
            new Object[]{"washing_machine", "Washing Machines", "Front-load, top-load, and semi-automatic laundry units.", "washing-machine", "GUIDED_AI_ASSISTED",
                "Guided laundry troubleshooting for drainage, spin, and inlet checks plus technician escalation.",
                "[\"Front Load Washer\",\"Top Load Washer\",\"Semi-Automatic Washer\",\"Washer-Dryer Combo\"]", 7},
            new Object[]{"water_purifier", "Water Purifiers & Filtration", "RO, UV, UF purifiers, and commercial filtration systems.", "water-check-outline", "GUIDED_AI_ASSISTED",
                "Guided flow, filter, and membrane triage with technician escalation for pressurized components.",
                "[\"RO Water Purifier\",\"UV/UF Purifier\",\"Under-Sink Filter\",\"Commercial RO Plant\"]", 8},
            new Object[]{"pump_motor", "Pumps & Motors", "Submersible, centrifugal, booster pumps, and AC motors.", "water-pump", "GUIDED_AI_ASSISTED",
                "Guided priming, flow, and overload triage with field technician escalation.",
                "[\"Submersible Pump\",\"Centrifugal Pump\",\"Pressure Booster Pump\",\"Single-Phase AC Motor\"]", 9}
        );

        for (Object[] c : cats) {
            String id = (String) c[0];
            EquipmentCategory cat = categoryRepository.findById(id).orElseGet(EquipmentCategory::new);
            cat.setId(id);
            cat.setName((String) c[1]);
            cat.setDescription((String) c[2]);
            cat.setIcon((String) c[3]);
            cat.setDiagnosticCoverage((String) c[4]);
            cat.setCoverageNote((String) c[5]);
            cat.setEquipmentTypesJson((String) c[6]);
            cat.setDisplayOrder((Integer) c[7]);
            cat.setActive(true);
            categoryRepository.save(cat);
        }
    }

    private Map<String, Symptom> seedSymptoms() {
        List<String[]> rows = List.of(
            // HVAC (15 canonical symptoms preserved)
            new String[]{"no-cooling", "hvac", "No cooling", "No cooling detected", "[\"no cooling\",\"not cooling\",\"doesn't cool\",\"warm air\"]"},
            new String[]{"reduced-cooling", "hvac", "Cooling decreases after operation", "Cooling drops after running for some time", "[\"cooling drops\",\"cooling decreases\",\"less cooling\",\"weak cooling\"]"},
            new String[]{"compressor-stops", "hvac", "Compressor stops", "Compressor shuts down during operation", "[\"compressor stops\",\"compressor shuts\",\"compressor off\"]"},
            new String[]{"outdoor-overheating", "hvac", "Outdoor unit overheating", "Outdoor unit becomes excessively hot", "[\"outdoor unit hot\",\"outdoor unit becomes very hot\",\"overheating\",\"very hot\"]"},
            new String[]{"delayed-cooling", "hvac", "Delayed onset (about 10 minutes)", "Cooling begins or drops after a delay", "[\"10 minutes\",\"ten minutes\",\"after a while\",\"delayed\"]"},
            new String[]{"indoor-no-power", "hvac", "Indoor unit not powering", "Indoor unit does not turn on", "[\"indoor unit not\",\"no power\",\"won't turn on\",\"not turning on\"]"},
            new String[]{"water-leakage", "hvac", "Water leakage", "Water dripping from indoor unit", "[\"water leak\",\"leaking water\",\"dripping\"]"},
            new String[]{"unusual-noise", "hvac", "Unusual noise", "Rattling or buzzing sound", "[\"noise\",\"rattling\",\"buzzing\",\"sound\"]"},
            new String[]{"compressor-cycling", "hvac", "Frequent compressor cycling", "Compressor repeatedly starts and stops", "[\"cycling\",\"cycles\",\"frequently stops\"]"},
            new String[]{"high-energy", "hvac", "High energy consumption", "Unusually high electricity consumption", "[\"high energy\",\"electricity bill\",\"consumption\"]"},
            new String[]{"weak-airflow", "hvac", "Weak airflow", "Low airflow from indoor unit", "[\"weak airflow\",\"low airflow\",\"airflow is weak\"]"},
            new String[]{"foul-odor", "hvac", "Foul odor", "Unpleasant smell from the unit", "[\"bad smell\",\"odor\",\"smell\"]"},
            new String[]{"sensor-error", "hvac", "Sensor or thermostat error", "Sensor malfunction or error code", "[\"sensor\",\"thermostat\",\"error code\"]"},
            new String[]{"fan-not-running", "hvac", "Outdoor fan not running", "Outdoor fan has stopped", "[\"fan not\",\"fan stopped\",\"outdoor fan\"]"},
            new String[]{"vibration", "hvac", "Excessive vibration", "Unit vibrates excessively", "[\"vibration\",\"vibrating\",\"shaking\"]"},

            // Refrigeration
            new String[]{"fridge-warm", "refrigeration", "Compartment not cold enough", "Fresh food or freezer compartment temperature is too warm", "[\"not cold\",\"warm\",\"spoiling\",\"not freezing\"]"},
            new String[]{"fridge-frost-buildup", "refrigeration", "Excessive frost or ice buildup", "Heavy frost on evaporator cover or freezer walls", "[\"frost\",\"ice buildup\",\"icing\",\"frozen coil\"]"},
            new String[]{"fridge-constant-run", "refrigeration", "Compressor runs continuously", "Unit runs without cycling off", "[\"runs constantly\",\"never stops\",\"continuous\",\"always running\"]"},
            new String[]{"fridge-water-inside", "refrigeration", "Water pooling inside", "Water collecting under crisper drawers or leaking", "[\"water inside\",\"pooling\",\"water under\",\"leaking\"]"},
            new String[]{"fridge-door-gap", "refrigeration", "Door seal gap or condensation", "Door does not seal tightly or sweats around gasket", "[\"door seal\",\"gasket\",\"door not closing\",\"condensation\"]"},

            // Washing Machine
            new String[]{"washer-not-draining", "washing_machine", "Water not draining", "Standing water remains in drum after cycle", "[\"not draining\",\"water stays\",\"won't drain\",\"standing water\"]"},
            new String[]{"washer-not-spinning", "washing_machine", "Drum not spinning", "Motor hums or cycle stops before spin", "[\"not spinning\",\"won't spin\",\"drum stuck\",\"no spin\"]"},
            new String[]{"washer-vibration", "washing_machine", "Excessive shaking or banging", "Heavy vibration during spin cycle", "[\"shaking\",\"banging\",\"walking\",\"vibration\"]"},
            new String[]{"washer-door-error", "washing_machine", "Door lock or lid error", "Cycle refuses to start due to door/lid latch", "[\"door lock\",\"lid switch\",\"won't lock\",\"door error\"]"},
            new String[]{"washer-slow-fill", "washing_machine", "Slow or no water fill", "Water fills very slowly or fails to enter drum", "[\"no water\",\"slow fill\",\"not filling\",\"inlet\"]"},

            // Water Purifier
            new String[]{"purifier-low-flow", "water_purifier", "Very slow purified flow", "Dispenser flow rate has dropped noticeably", "[\"slow flow\",\"low flow\",\"trickle\",\"slow water\"]"},
            new String[]{"purifier-taste-tds", "water_purifier", "Unusual taste or high TDS", "Water tastes off or TDS reading is elevated", "[\"bad taste\",\"high tds\",\"smell\",\"salty\"]"},
            new String[]{"purifier-continuous-reject", "water_purifier", "Continuous reject water flow", "Drain line runs even when tank is full", "[\"reject water\",\"waste water\",\"continuous drain\",\"never shuts off\"]"},
            new String[]{"purifier-no-output", "water_purifier", "No purified water output", "Booster runs or unit is powered with zero output", "[\"no water\",\"no output\",\"dry\",\"nothing coming\"]"},

            // Pumps & Motors
            new String[]{"pump-no-delivery", "pump_motor", "Pump runs without water delivery", "Motor spins but little or no water is pumped", "[\"no water\",\"not pumping\",\"dry run\",\"no pressure\"]"},
            new String[]{"pump-humming-trip", "pump_motor", "Motor hums or trips overload", "Motor hums without starting or thermal breaker trips", "[\"humming\",\"trips\",\"breaker\",\"overload\",\"won't start\"]"},
            new String[]{"pump-seal-leak", "pump_motor", "Shaft or casing leakage", "Water seeping from mechanical seal or housing", "[\"seal leak\",\"dripping\",\"casing leak\",\"water leak\"]"},

            // Home Appliances (general starter symptoms)
            new String[]{"appliance-no-power", "home_appliances", "Appliance does not power on", "No display, indicator, or motor response", "[\"no power\",\"dead\",\"won't turn on\",\"not starting\"]"},
            new String[]{"appliance-not-heating-cooling", "home_appliances", "Heating or cooling malfunction", "Water heater, microwave, or fridge fails to reach temperature", "[\"not heating\",\"cold\",\"not cooling\",\"warm\",\"lukewarm\"]"},
            new String[]{"appliance-leak-drain", "home_appliances", "Water leak or drainage issue", "Water pooling or failing to drain during cycle", "[\"leak\",\"leaking\",\"not draining\",\"standing water\"]"},

            // Industrial Equipment (starter symptoms)
            new String[]{"industrial-pressure-drop", "industrial", "Low pressure or output drop", "Compressor, pump, or hydraulic pressure below target", "[\"low pressure\",\"no pressure\",\"output drop\",\"air leak\"]"},
            new String[]{"industrial-overheat-trip", "industrial", "Overheating or overload trip", "Unit shuts down on thermal or overload protection", "[\"overheat\",\"trips\",\"shutdown\",\"high temp\",\"breaker\"]"},

            // IT & Electronics (starter symptoms)
            new String[]{"it-no-connectivity", "it_electronics", "No network or intermittent link", "Router, switch, or workstation loses link or drops packets", "[\"no internet\",\"disconnect\",\"packet loss\",\"link down\",\"wifi\"]"},
            new String[]{"it-boot-hardware-fault", "it_electronics", "No boot, power, or print jam", "Device fails POST, displays error LED, or jams media", "[\"won't boot\",\"no display\",\"paper jam\",\"error\",\"beeping\"]"}
        );

        Map<String, Symptom> map = new HashMap<>();
        for (String[] row : rows) {
            Symptom s = symptomRepository.findById(row[0]).orElseGet(Symptom::new);
            s.setId(row[0]);
            s.setCategoryId(row[1]);
            s.setLabel(row[2]);
            s.setDescription(row[3]);
            s.setKeywordsJson(row[4]);
            map.put(row[0], symptomRepository.save(s));
        }
        return map;
    }

    private Map<String, Cause> seedCauses(Map<String, Symptom> symptoms) {
        Map<String, Cause> causes = new HashMap<>();

        // HVAC (10 original causes preserved)
        addCause(causes, symptoms, "condenser-airflow", "hvac", "Condenser / airflow restriction",
                "Restricted outdoor airflow causes heat buildup.",
                "Heat builds when outdoor airflow cannot carry condenser load away.",
                "Split AC systems", "Strong",
                "reduced-cooling", "outdoor-overheating", "weak-airflow", "delayed-cooling");

        addCause(causes, symptoms, "capacitor-degradation", "hvac", "Capacitor degradation",
                "A degraded capacitor may cause unstable operation.",
                "A weak capacitor can let the system start, then fail under sustained load.",
                "Split AC compressors and fan motors", "Moderate",
                "compressor-stops", "reduced-cooling", "delayed-cooling", "compressor-cycling");

        addCause(causes, symptoms, "refrigerant-issue", "hvac", "Refrigerant charge issue",
                "Incorrect refrigerant charge affects heat transfer.",
                "Incorrect charge can reduce heat transfer and make the system work harder.",
                "All split AC refrigerant circuits", "Moderate",
                "no-cooling", "reduced-cooling", "weak-airflow", "high-energy");

        addCause(causes, symptoms, "outdoor-fan-failure", "hvac", "Outdoor fan failure",
                "Outdoor fan malfunction affects heat rejection.",
                "A stopped fan removes the condenser's main heat-rejection path.",
                "Outdoor split AC units", "Moderate",
                "outdoor-overheating", "compressor-stops", "fan-not-running", "reduced-cooling");

        addCause(causes, symptoms, "compressor-protection", "hvac", "Compressor protection / fault",
                "Thermal or electrical protection may interrupt compressor operation.",
                "Thermal or electrical protection may open when compressor conditions exceed limits.",
                "Split AC compressor assemblies", "Low-Moderate",
                "compressor-stops", "outdoor-overheating", "compressor-cycling", "delayed-cooling");

        addCause(causes, symptoms, "evaporator-blockage", "hvac", "Evaporator or filter blockage",
                "Restricted indoor airflow reduces cooling performance.",
                "Restricted indoor airflow reduces delivered cooling and can create condensate issues.",
                "Indoor split AC units", "Moderate",
                "weak-airflow", "reduced-cooling", "water-leakage", "foul-odor");

        addCause(causes, symptoms, "drain-blockage", "hvac", "Condensate drain blockage",
                "Blocked drainage causes condensate to accumulate.",
                "Blocked condensate drainage causes water to back up at the indoor unit.",
                "Indoor split AC drain systems", "Strong",
                "water-leakage", "foul-odor", "weak-airflow");

        addCause(causes, symptoms, "electrical-fault", "hvac", "Electrical supply or wiring fault",
                "Electrical instability can interrupt system operation.",
                "An unstable supply or loose connection can interrupt controls and compressor operation.",
                "Split AC electrical circuits", "Moderate",
                "indoor-no-power", "compressor-stops", "sensor-error", "unusual-noise");

        addCause(causes, symptoms, "sensor-thermostat", "hvac", "Sensor / thermostat issue",
                "Incorrect temperature feedback can affect cooling cycles.",
                "Incorrect temperature feedback can trigger premature cycling or prevent a cooling call.",
                "Inverter and fixed-speed split AC controls", "Low-Moderate",
                "sensor-error", "compressor-cycling", "reduced-cooling", "no-cooling");

        addCause(causes, symptoms, "mounting-vibration", "hvac", "Loose mounting or fan imbalance",
                "Mechanical imbalance or loose hardware can cause vibration.",
                "Mechanical imbalance or loose hardware creates noise and can reduce fan performance.",
                "Indoor and outdoor split AC assemblies", "Low-Moderate",
                "vibration", "unusual-noise", "outdoor-overheating");

        // Refrigeration causes
        addCause(causes, symptoms, "fridge-defrost-failure", "refrigeration", "Defrost system or evaporator icing",
                "Frost buildup blocks airflow between freezer and fresh-food sections.",
                "Defrost heater, bimetal thermostat, or defrost timer failure leads to iced coils.",
                "Frost-free refrigerators and freezers", "Moderate",
                "fridge-warm", "fridge-frost-buildup", "fridge-constant-run");

        addCause(causes, symptoms, "fridge-condenser-dust", "refrigeration", "Dusty condenser coils or fan stall",
                "Heat cannot reject from rear or bottom condenser coils.",
                "Lint/dust buildup forces continuous compressor runtime and warm cabinet temps.",
                "Domestic & commercial refrigeration", "Strong",
                "fridge-warm", "fridge-constant-run");

        addCause(causes, symptoms, "fridge-gasket-leak", "refrigeration", "Door gasket wear or drain clog",
                "Warm humid air enters cabinet or defrost drain backs up.",
                "Worn gasket or blocked defrost drain causes frost, sweating, and interior pooling.",
                "All refrigerator doors & drains", "Strong",
                "fridge-door-gap", "fridge-water-inside", "fridge-frost-buildup");

        // Washing Machine causes
        addCause(causes, symptoms, "washer-drain-pump-block", "washing_machine", "Drain pump filter or hose obstruction",
                "Coins, lint, or debris block water evacuation.",
                "Blocked drain prevents water exit and causes spin interlock to abort.",
                "Front-load & top-load washers", "Strong",
                "washer-not-draining", "washer-not-spinning");

        addCause(causes, symptoms, "washer-suspension-balance", "washing_machine", "Unbalanced load or worn dampers",
                "Load distribution or suspension wear triggers vibration.",
                "Uneven drum load or worn shock absorbers causes violent spin oscillation.",
                "Automatic washing machines", "Moderate",
                "washer-vibration", "washer-not-spinning");

        addCause(causes, symptoms, "washer-inlet-door-fault", "washing_machine", "Inlet screen clog or door latch fault",
                "Restricted water entry or unconfirmed door lock halts cycle.",
                "Calcified inlet mesh or faulty door switch stops fill or spin progression.",
                "Front-load & top-load washers", "Moderate",
                "washer-slow-fill", "washer-door-error");

        // Water Purifier causes
        addCause(causes, symptoms, "purifier-filter-fouling", "water_purifier", "Sediment/carbon pre-filter or RO membrane fouling",
                "Exhausted cartridges restrict flow and degrade TDS rejection.",
                "Clogged pre-filters starve the membrane; fouled membrane raises TDS.",
                "RO & UV/UF water purifiers", "Strong",
                "purifier-low-flow", "purifier-taste-tds", "purifier-no-output");

        addCause(causes, symptoms, "purifier-shutoff-valve", "water_purifier", "Auto shut-off valve or float switch fault",
                "Valve fails to close when storage tank fills.",
                "Stuck float or ASOV causes continuous waste water flow.",
                "RO storage purifiers", "Moderate",
                "purifier-continuous-reject", "purifier-low-flow");

        // Pump & Motor causes
        addCause(causes, symptoms, "pump-airlock-priming", "pump_motor", "Loss of prime or suction air leak",
                "Air pocket in suction line prevents water lift.",
                "Pump runs dry/noisy without delivering pressure until air leak is sealed and primed.",
                "Centrifugal & booster pumps", "Strong",
                "pump-no-delivery");

        addCause(causes, symptoms, "pump-impeller-overload", "pump_motor", "Jammed impeller, start capacitor, or seal wear",
                "Mechanical binding or weak start capacitor trips overload.",
                "Debris or bearing drag increases current draw and heats windings.",
                "Single-phase pumps & motors", "Moderate",
                "pump-humming-trip", "pump-seal-leak", "pump-no-delivery");

        // Home Appliances starter cause
        addCause(causes, symptoms, "appliance-power-supply-drain", "home_appliances", "Supply, element, or drain obstruction",
                "Common appliance inlet, heating/cooling element, or drain blockage.",
                "Verify safe power isolation, outlet voltage, and visible inlet/drain lines.",
                "Home appliances", "Low-Moderate",
                "appliance-no-power", "appliance-not-heating-cooling", "appliance-leak-drain");

        // Industrial Equipment starter cause
        addCause(causes, symptoms, "industrial-pressure-thermal", "industrial", "Air/fluid pressure loss or thermal overload",
                "Intake restriction, seal leak, or sustained overload triggers protection.",
                "Industrial compressors, pumps, and hydraulic systems require lock-out/tag-out checks.",
                "Industrial pumps, compressors, and generators", "Low-Moderate",
                "industrial-pressure-drop", "industrial-overheat-trip");

        return causes;
    }

    private void addCause(
            Map<String, Cause> causes,
            Map<String, Symptom> symptoms,
            String id,
            String categoryId,
            String name,
            String description,
            String failurePattern,
            String compatibility,
            String confidence,
            String... symptomIds) {

        Cause cause = causeRepository.findById(id).orElseGet(Cause::new);
        cause.setId(id);
        cause.setCategoryId(categoryId);
        cause.setName(name);
        cause.setDescription(description);
        cause.setFailurePattern(failurePattern);
        cause.setCompatibility(compatibility);
        cause.setConfidence(confidence);

        Set<Symptom> linked = new HashSet<>();
        for (String sid : symptomIds) {
            Symptom s = symptoms.get(sid);
            if (s != null) linked.add(s);
        }
        cause.setSymptoms(linked);
        causes.put(id, causeRepository.save(cause));
    }

    private void seedChecks(Map<String, Cause> causes) {
        List<Object[]> checkRows = List.of(
            // HVAC 28 checks preserved
            new Object[]{"condenser-cleanliness", "hvac", "Inspect condenser cleanliness", "Is the outdoor coil visibly blocked or heavily soiled?", List.of("condenser-airflow")},
            new Object[]{"outdoor-fan-operation", "hvac", "Check outdoor fan operation", "Does the outdoor fan run normally while cooling is requested?", List.of("condenser-airflow", "outdoor-fan-failure")},
            new Object[]{"airflow-obstruction", "hvac", "Check airflow obstruction", "Is clearance around the outdoor unit unobstructed?", List.of("condenser-airflow")},
            new Object[]{"capacitor-health", "hvac", "Test capacitor health", "Does measured capacitance remain within the rated tolerance?", List.of("capacitor-degradation")},
            new Object[]{"compressor-current", "hvac", "Measure compressor current", "Is compressor current stable and within the nameplate range?", List.of("capacitor-degradation", "compressor-protection")},
            new Object[]{"start-load", "hvac", "Observe start load", "Does the compressor start cleanly without an abnormal surge?", List.of("capacitor-degradation")},
            new Object[]{"suction-pressure", "hvac", "Check suction pressure", "Is suction pressure consistent with the equipment specification?", List.of("refrigerant-issue")},
            new Object[]{"leak-inspection", "hvac", "Inspect for refrigerant leaks", "Are there signs of oil residue or a leak at connections?", List.of("refrigerant-issue")},
            new Object[]{"temperature-split", "hvac", "Measure temperature split", "Is the indoor return-to-supply temperature split in range?", List.of("refrigerant-issue")},
            new Object[]{"fan-capacitor", "hvac", "Test fan capacitor", "Does the outdoor fan capacitor test within tolerance?", List.of("outdoor-fan-failure")},
            new Object[]{"fan-wiring", "hvac", "Inspect fan wiring", "Are fan terminals secure and free from heat damage?", List.of("outdoor-fan-failure")},
            new Object[]{"thermal-protection", "hvac", "Check thermal protection", "Does protection open only after an abnormal temperature rise?", List.of("compressor-protection")},
            new Object[]{"terminal-resistance", "hvac", "Measure compressor terminals", "Are terminal resistances balanced and isolated from ground?", List.of("compressor-protection")},
            new Object[]{"filter-condition", "hvac", "Inspect indoor filter", "Is the filter clean enough to maintain rated airflow?", List.of("evaporator-blockage")},
            new Object[]{"evaporator-cleanliness", "hvac", "Inspect evaporator cleanliness", "Is the indoor coil clear of dust or biological buildup?", List.of("evaporator-blockage")},
            new Object[]{"indoor-airflow", "hvac", "Confirm indoor airflow", "Is air leaving the indoor unit at a normal volume?", List.of("evaporator-blockage")},
            new Object[]{"drain-flow", "hvac", "Test condensate drain flow", "Does water drain freely without backing up?", List.of("drain-blockage")},
            new Object[]{"drain-pan-condition", "hvac", "Inspect drain pan", "Is the pan seated, intact, and free of standing water?", List.of("drain-blockage")},
            new Object[]{"drain-line-cleaning", "hvac", "Clear drain line", "Does clearing the line restore normal condensate flow?", List.of("drain-blockage")},
            new Object[]{"supply-voltage", "hvac", "Measure supply voltage", "Is supply voltage stable under operating load?", List.of("electrical-fault")},
            new Object[]{"terminal-tightness", "hvac", "Inspect terminal tightness", "Are supply and control terminals tight with no discoloration?", List.of("electrical-fault")},
            new Object[]{"control-board", "hvac", "Inspect control board", "Are board indicators and control outputs behaving normally?", List.of("electrical-fault")},
            new Object[]{"sensor-resistance", "hvac", "Test sensor resistance", "Does sensor resistance match the ambient temperature curve?", List.of("sensor-thermostat")},
            new Object[]{"thermostat-setting", "hvac", "Confirm thermostat setting", "Is the setpoint and mode appropriate for the service call?", List.of("sensor-thermostat")},
            new Object[]{"control-signal", "hvac", "Verify cooling control signal", "Does the control signal remain present during the cooling request?", List.of("sensor-thermostat")},
            new Object[]{"mounting-hardware", "hvac", "Inspect mounting hardware", "Are brackets and mounting fasteners secure?", List.of("mounting-vibration")},
            new Object[]{"fan-balance", "hvac", "Check fan balance", "Does the fan rotate without wobble or blade contact?", List.of("mounting-vibration")},
            new Object[]{"vibration-source", "hvac", "Trace vibration source", "Can the vibration be isolated to a fan, compressor, or mounting point?", List.of("mounting-vibration")},

            // Refrigeration checks
            new Object[]{"fridge-coil-frost-check", "refrigeration", "Inspect evaporator frost pattern", "Is heavy frost blocking airflow vents inside the freezer?", List.of("fridge-defrost-failure")},
            new Object[]{"fridge-condenser-check", "refrigeration", "Check rear/bottom condenser cleanliness", "Are condenser coils free of dust and is the condenser fan spinning?", List.of("fridge-condenser-dust")},
            new Object[]{"fridge-gasket-check", "refrigeration", "Inspect door gasket & drain tube", "Does the door seal hold a paper strip firmly and is the drain clear?", List.of("fridge-gasket-leak")},

            // Washing machine checks
            new Object[]{"washer-trap-check", "washing_machine", "Inspect drain pump trap & hose", "Is the front coin trap or drain hose clear of debris?", List.of("washer-drain-pump-block")},
            new Object[]{"washer-level-check", "washing_machine", "Check leveling feet & load balance", "Are all four feet firmly seated without rocking?", List.of("washer-suspension-balance")},
            new Object[]{"washer-inlet-latch-check", "washing_machine", "Check inlet filter screen & door latch", "Is water pressure adequate and does the door lock click firmly?", List.of("washer-inlet-door-fault")},

            // Water purifier checks
            new Object[]{"purifier-prefilter-check", "water_purifier", "Inspect sediment & carbon filter age", "Are pre-filters within service life and passing water freely?", List.of("purifier-filter-fouling")},
            new Object[]{"purifier-tds-check", "water_purifier", "Measure input vs output TDS", "Is TDS reduction meeting expected RO rejection ratio?", List.of("purifier-filter-fouling")},
            new Object[]{"purifier-float-check", "water_purifier", "Inspect tank float & ASOV", "Does reject flow stop when the tank float rises?", List.of("purifier-shutoff-valve")},

            // Pump & motor checks
            new Object[]{"pump-prime-check", "pump_motor", "Verify pump priming & suction seal", "Is the pump casing filled with water and suction union airtight?", List.of("pump-airlock-priming")},
            new Object[]{"pump-shaft-check", "pump_motor", "Check shaft rotation & seal area (power OFF)", "With power disconnected, does the shaft turn freely without seal weeping?", List.of("pump-impeller-overload")},

            // Home Appliances starter check
            new Object[]{"appliance-supply-drain-check", "home_appliances", "Inspect power supply & accessible drain/filter", "Is outlet power verified and are visible filters/hoses unobstructed?", List.of("appliance-power-supply-drain")},

            // Industrial starter check
            new Object[]{"industrial-loto-pressure-check", "industrial", "Inspect intake filter, gauges & thermal reset (LOTO)", "With lock-out/tag-out verified where applicable, are intake filters and pressure gauges within nominal range?", List.of("industrial-pressure-thermal")}
        );

        for (Object[] row : checkRows) {
            String id = (String) row[0];
            DiagnosticCheck check = checkRepository.findById(id).orElseGet(DiagnosticCheck::new);
            check.setId(id);
            check.setCategoryId((String) row[1]);
            check.setName((String) row[2]);
            check.setPrompt((String) row[3]);
            Set<Cause> linkedCauses = new HashSet<>();
            @SuppressWarnings("unchecked")
            List<String> causeIds = (List<String>) row[4];
            for (String cid : causeIds) {
                Cause c = causes.get(cid);
                if (c != null) linkedCauses.add(c);
            }
            check.setCauses(linkedCauses);
            checkRepository.save(check);
        }
    }
}

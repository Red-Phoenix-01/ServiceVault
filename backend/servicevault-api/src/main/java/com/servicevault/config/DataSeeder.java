
package com.servicevault.config;

import com.servicevault.entity.Symptom;
import com.servicevault.entity.Cause;
import com.servicevault.entity.DiagnosticCheck;

import com.servicevault.repository.SymptomRepository;
import com.servicevault.repository.CauseRepository;
import com.servicevault.repository.DiagnosticCheckRepository;

import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

@Configuration
public class DataSeeder {

    @Bean
    CommandLineRunner seedDiagnosticKnowledge(
            SymptomRepository symptomRepository,
            CauseRepository causeRepository,
            DiagnosticCheckRepository checkRepository) {

        return args -> seed(
                symptomRepository,
                causeRepository,
                checkRepository
        );
    }

    @Transactional
    public void seed(
            SymptomRepository symptomRepository,
            CauseRepository causeRepository,
            DiagnosticCheckRepository checkRepository) {

        // -----------------------------------------
        // 1. SYMPTOMS
        // -----------------------------------------

        Map<String, String[]> symptomData = new LinkedHashMap<>();

        symptomData.put("no-cooling", new String[]{
                "No cooling",
                "No cooling detected"
        });

        symptomData.put("reduced-cooling", new String[]{
                "Cooling decreases after operation",
                "Cooling drops after running for some time"
        });

        symptomData.put("compressor-stops", new String[]{
                "Compressor stops",
                "Compressor shuts down during operation"
        });

        symptomData.put("outdoor-overheating", new String[]{
                "Outdoor unit overheating",
                "Outdoor unit becomes excessively hot"
        });

        symptomData.put("delayed-cooling", new String[]{
                "Delayed cooling",
                "Cooling begins after a delay"
        });

        symptomData.put("indoor-no-power", new String[]{
                "Indoor unit not powering",
                "Indoor unit does not turn on"
        });

        symptomData.put("water-leakage", new String[]{
                "Water leakage",
                "Water dripping from indoor unit"
        });

        symptomData.put("unusual-noise", new String[]{
                "Unusual noise",
                "Rattling or buzzing sound"
        });

        symptomData.put("compressor-cycling", new String[]{
                "Frequent compressor cycling",
                "Compressor repeatedly starts and stops"
        });

        symptomData.put("high-energy", new String[]{
                "High energy consumption",
                "Unusually high electricity consumption"
        });

        symptomData.put("weak-airflow", new String[]{
                "Weak airflow",
                "Low airflow from indoor unit"
        });

        symptomData.put("foul-odor", new String[]{
                "Foul odor",
                "Unpleasant smell from the unit"
        });

        symptomData.put("sensor-error", new String[]{
                "Sensor or thermostat error",
                "Sensor malfunction or error code"
        });

        symptomData.put("fan-not-running", new String[]{
                "Outdoor fan not running",
                "Outdoor fan has stopped"
        });

        symptomData.put("vibration", new String[]{
                "Excessive vibration",
                "Unit vibrates excessively"
        });

        Map<String, Symptom> symptoms = new HashMap<>();

        symptomData.forEach((id, data) -> {
            Symptom symptom = symptomRepository.findById(id)
                    .orElseGet(() -> {
                        Symptom s = new Symptom();
                        s.setId(id);
                        return s;
                    });

            symptom.setLabel(data[0]);
            symptom.setDescription(data[1]);

            symptoms.put(id, symptomRepository.save(symptom));
        });

        // -----------------------------------------
        // 2. DIAGNOSTIC CAUSES
        // -----------------------------------------

        Map<String, Cause> causes = new HashMap<>();

        addCause(causes, causeRepository, symptoms,
                "condenser-airflow",
                "Condenser / airflow restriction",
                "Restricted outdoor airflow causes heat buildup.",
                "Heat builds when outdoor airflow cannot carry condenser load away.",
                "Split AC systems", "Strong",
                "reduced-cooling", "outdoor-overheating",
                "weak-airflow", "delayed-cooling");

        addCause(causes, causeRepository, symptoms,
                "capacitor-degradation",
                "Capacitor degradation",
                "A degraded capacitor may cause unstable operation.",
                "A weak capacitor can let the system start, then fail under sustained load.",
                "Split AC compressors and fan motors", "Moderate",
                "compressor-stops", "reduced-cooling",
                "delayed-cooling", "compressor-cycling");

        addCause(causes, causeRepository, symptoms,
                "refrigerant-issue",
                "Refrigerant charge issue",
                "Incorrect refrigerant charge affects heat transfer.",
                "Incorrect charge can reduce heat transfer and make the system work harder.",
                "All split AC refrigerant circuits", "Moderate",
                "no-cooling", "reduced-cooling",
                "weak-airflow", "high-energy");

        addCause(causes, causeRepository, symptoms,
                "outdoor-fan-failure",
                "Outdoor fan failure",
                "Outdoor fan malfunction affects heat rejection.",
                "A stopped fan removes the condenser's main heat-rejection path.",
                "Outdoor split AC units", "Moderate",
                "outdoor-overheating", "compressor-stops",
                "fan-not-running", "reduced-cooling");

        addCause(causes, causeRepository, symptoms,
                "compressor-protection",
                "Compressor protection / fault",
                "Thermal or electrical protection may interrupt compressor operation.",
                "Thermal or electrical protection may open when compressor conditions exceed limits.",
                "Split AC compressor assemblies", "Low-Moderate",
                "compressor-stops", "outdoor-overheating",
                "compressor-cycling", "delayed-cooling");

        addCause(causes, causeRepository, symptoms,
                "evaporator-blockage",
                "Evaporator or filter blockage",
                "Restricted indoor airflow reduces cooling performance.",
                "Restricted indoor airflow reduces delivered cooling and can create condensate issues.",
                "Indoor split AC units", "Moderate",
                "weak-airflow", "reduced-cooling",
                "water-leakage", "foul-odor");

        addCause(causes, causeRepository, symptoms,
                "drain-blockage",
                "Condensate drain blockage",
                "Blocked drainage causes condensate to accumulate.",
                "Blocked condensate drainage causes water to back up at the indoor unit.",
                "Indoor split AC drain systems", "Strong",
                "water-leakage", "foul-odor", "weak-airflow");

        addCause(causes, causeRepository, symptoms,
                "electrical-fault",
                "Electrical supply or wiring fault",
                "Electrical instability can interrupt system operation.",
                "An unstable supply or loose connection can interrupt controls and compressor operation.",
                "Split AC electrical circuits", "Moderate",
                "indoor-no-power", "compressor-stops",
                "sensor-error", "unusual-noise");

        addCause(causes, causeRepository, symptoms,
                "sensor-thermostat",
                "Sensor / thermostat issue",
                "Incorrect temperature feedback can affect cooling cycles.",
                "Incorrect temperature feedback can trigger premature cycling or prevent a cooling call.",
                "Inverter and fixed-speed split AC controls", "Low-Moderate",
                "sensor-error", "compressor-cycling",
                "reduced-cooling", "no-cooling");

        addCause(causes, causeRepository, symptoms,
                "mounting-vibration",
                "Loose mounting or fan imbalance",
                "Mechanical imbalance or loose hardware can cause vibration.",
                "Mechanical imbalance or loose hardware creates noise and can reduce fan performance.",
                "Indoor and outdoor split AC assemblies", "Low-Moderate",
                "vibration", "unusual-noise", "outdoor-overheating");

        // -----------------------------------------
        // 3. DIAGNOSTIC CHECKS
        // -----------------------------------------

        Map<String, String[]> checkData = new LinkedHashMap<>();

        checkData.put("condenser-cleanliness", new String[]{
                "Inspect condenser cleanliness",
                "Is the outdoor coil visibly blocked or heavily soiled?"
        });

        checkData.put("outdoor-fan-operation", new String[]{
                "Check outdoor fan operation",
                "Does the outdoor fan run normally while cooling is requested?"
        });

        checkData.put("airflow-obstruction", new String[]{
                "Check airflow obstruction",
                "Is clearance around the outdoor unit unobstructed?"
        });

        checkData.put("capacitor-health", new String[]{
                "Test capacitor health",
                "Does measured capacitance remain within the rated tolerance?"
        });

        checkData.put("compressor-current", new String[]{
                "Measure compressor current",
                "Is compressor current stable and within the nameplate range?"
        });

        checkData.put("start-load", new String[]{
                "Observe start load",
                "Does the compressor start cleanly without an abnormal surge?"
        });

        checkData.put("suction-pressure", new String[]{
                "Check suction pressure",
                "Is suction pressure consistent with the equipment specification?"
        });

        checkData.put("leak-inspection", new String[]{
                "Inspect for refrigerant leaks",
                "Are there signs of oil residue or a leak at connections?"
        });

        checkData.put("temperature-split", new String[]{
                "Measure temperature split",
                "Is the indoor return-to-supply temperature split in range?"
        });

        checkData.put("fan-capacitor", new String[]{
                "Test fan capacitor",
                "Does the outdoor fan capacitor test within tolerance?"
        });

        checkData.put("fan-wiring", new String[]{
                "Inspect fan wiring",
                "Are fan terminals secure and free from heat damage?"
        });

        checkData.put("thermal-protection", new String[]{
                "Check thermal protection",
                "Does protection open only after an abnormal temperature rise?"
        });

        checkData.put("terminal-resistance", new String[]{
                "Measure compressor terminals",
                "Are terminal resistances balanced and isolated from ground?"
        });

        checkData.put("filter-condition", new String[]{
                "Inspect indoor filter",
                "Is the filter clean enough to maintain rated airflow?"
        });

        checkData.put("evaporator-cleanliness", new String[]{
                "Inspect evaporator cleanliness",
                "Is the indoor coil clear of dust or biological buildup?"
        });

        checkData.put("indoor-airflow", new String[]{
                "Confirm indoor airflow",
                "Is air leaving the indoor unit at a normal volume?"
        });

        checkData.put("drain-flow", new String[]{
                "Test condensate drain flow",
                "Does water drain freely without backing up?"
        });

        checkData.put("drain-pan-condition", new String[]{
                "Inspect drain pan",
                "Is the pan seated, intact, and free of standing water?"
        });

        checkData.put("drain-line-cleaning", new String[]{
                "Clear drain line",
                "Does clearing the line restore normal condensate flow?"
        });

        checkData.put("supply-voltage", new String[]{
                "Measure supply voltage",
                "Is supply voltage stable under operating load?"
        });

        checkData.put("terminal-tightness", new String[]{
                "Inspect terminal tightness",
                "Are supply and control terminals tight with no discoloration?"
        });

        checkData.put("control-board", new String[]{
                "Inspect control board",
                "Are board indicators and control outputs behaving normally?"
        });

        checkData.put("sensor-resistance", new String[]{
                "Test sensor resistance",
                "Does sensor resistance match the ambient temperature curve?"
        });

        checkData.put("thermostat-setting", new String[]{
                "Confirm thermostat setting",
                "Is the setpoint and mode appropriate for the service call?"
        });

        checkData.put("control-signal", new String[]{
                "Verify cooling control signal",
                "Does the control signal remain present during the cooling request?"
        });

        checkData.put("mounting-hardware", new String[]{
                "Inspect mounting hardware",
                "Are brackets and mounting fasteners secure?"
        });

        checkData.put("fan-balance", new String[]{
                "Check fan balance",
                "Does the fan rotate without wobble or blade contact?"
        });

        checkData.put("vibration-source", new String[]{
                "Trace vibration source",
                "Can the vibration be isolated to a fan, compressor, or mounting point?"
        });

        Map<String, DiagnosticCheck> checks = new HashMap<>();

        checkData.forEach((id, data) -> {
            DiagnosticCheck check = checkRepository.findById(id)
                    .orElseGet(() -> {
                        DiagnosticCheck c = new DiagnosticCheck();
                        c.setId(id);
                        return c;
                    });

            check.setName(data[0]);
            check.setPrompt(data[1]);
            check.setCauses(new HashSet<>());

            checks.put(id, check);
        });

        // Associate checks with causes.
        linkChecks(checks, causes,
                "condenser-airflow",
                "condenser-cleanliness",
                "outdoor-fan-operation",
                "airflow-obstruction");

        linkChecks(checks, causes,
                "capacitor-degradation",
                "capacitor-health",
                "compressor-current",
                "start-load");

        linkChecks(checks, causes,
                "refrigerant-issue",
                "suction-pressure",
                "leak-inspection",
                "temperature-split");

        linkChecks(checks, causes,
                "outdoor-fan-failure",
                "outdoor-fan-operation",
                "fan-capacitor",
                "fan-wiring");

        linkChecks(checks, causes,
                "compressor-protection",
                "compressor-current",
                "thermal-protection",
                "terminal-resistance");

        linkChecks(checks, causes,
                "evaporator-blockage",
                "filter-condition",
                "evaporator-cleanliness",
                "indoor-airflow");

        linkChecks(checks, causes,
                "drain-blockage",
                "drain-flow",
                "drain-pan-condition",
                "drain-line-cleaning");

        linkChecks(checks, causes,
                "electrical-fault",
                "supply-voltage",
                "terminal-tightness",
                "control-board");

        linkChecks(checks, causes,
                "sensor-thermostat",
                "sensor-resistance",
                "thermostat-setting",
                "control-signal");

        linkChecks(checks, causes,
                "mounting-vibration",
                "mounting-hardware",
                "fan-balance",
                "vibration-source");

        checkRepository.saveAll(checks.values());

        System.out.println("======================================");
        System.out.println("SERVICEVAULT KNOWLEDGE SEEDED");
        System.out.println("Symptoms: " + symptoms.size());
        System.out.println("Causes: " + causes.size());
        System.out.println("Checks: " + checks.size());
        System.out.println("======================================");
    }

    private void addCause(
            Map<String, Cause> causes,
            CauseRepository repository,
            Map<String, Symptom> symptoms,
            String id,
            String name,
            String description,
            String failurePattern,
            String compatibility,
            String confidence,
            String... symptomIds) {

        Cause cause = repository.findById(id)
                .orElseGet(() -> {
                    Cause c = new Cause();
                    c.setId(id);
                    return c;
                });

        cause.setName(name);
        cause.setDescription(description);
        cause.setFailurePattern(failurePattern);
        cause.setCompatibility(compatibility);
        cause.setConfidence(confidence);

        Set<Symptom> associatedSymptoms = new HashSet<>();

        for (String symptomId : symptomIds) {
            Symptom symptom = symptoms.get(symptomId);
            if (symptom != null) {
                associatedSymptoms.add(symptom);
            }
        }

        cause.setSymptoms(associatedSymptoms);
        causes.put(id, repository.save(cause));
    }

    private void linkChecks(
            Map<String, DiagnosticCheck> checks,
            Map<String, Cause> causes,
            String causeId,
            String... checkIds) {

        Cause cause = causes.get(causeId);

        for (String checkId : checkIds) {
            DiagnosticCheck check = checks.get(checkId);
            if (check != null && cause != null) {
                check.getCauses().add(cause);
            }
        }
    }
}

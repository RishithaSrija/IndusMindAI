import datetime
import random
import logging
from sqlalchemy.orm import Session

from .models import User, Entity, MaintenanceRecord, Incident, AuditRecord, Document, ComplianceResult
from ..core.security import get_password_hash
from ..services.entity_service import entity_service
from ..services.rag_service import rag_service

logger = logging.getLogger("indusmind.seeder")

def run_seeder(db: Session):
    logger.info("Checking if database is already seeded...")
    
    if db.query(MaintenanceRecord).count() >= 50:
        logger.info("Database is already seeded with full dataset.")
        return

    logger.info("Seeding database with exact Command Center records...")
    
    # Clear existing to prevent duplicates/conflicts
    db.query(ComplianceResult).delete()
    db.query(AuditRecord).delete()
    db.query(Incident).delete()
    db.query(MaintenanceRecord).delete()
    db.query(Document).delete()
    
    # Keep users or seed them
    if db.query(User).count() == 0:
        hashed_password = get_password_hash("password123")
        admin = User(username="admin", email="admin@indusmind.ai", hashed_password=hashed_password, role="admin")
        engineer = User(username="engineer", email="engineer@indusmind.ai", hashed_password=hashed_password, role="engineer")
        safety = User(username="safety_officer", email="safety@indusmind.ai", hashed_password=hashed_password, role="safety_officer")
        auditor = User(username="auditor", email="auditor@indusmind.ai", hashed_password=hashed_password, role="auditor")
        db.add_all([admin, engineer, safety, auditor])
        db.commit()
    
    admin = db.query(User).filter(User.role == "admin").first()
    engineer = db.query(User).filter(User.role == "engineer").first()
    safety_officer = db.query(User).filter(User.role == "safety_officer").first()
    auditor = db.query(User).filter(User.role == "auditor").first()

    # Clear entities and relationships for rebuild
    db.query(Entity).delete()
    db.commit()

    # 2. Seed 12 Primary Machinery Nodes (Equipment)
    equipments_data = [
        {"name": "Boiler B12", "tag": "B12", "manufacturer": "Babcock & Wilcox", "location": "Power Boiler House Section A", "pressure": "85 Bar", "temp": "450C"},
        {"name": "Centrifugal Pump P101", "tag": "P101", "manufacturer": "Sulzer Pumps", "location": "Sector 4 Fluid Transfer Block", "pressure": "45 Bar", "temp": "65C"},
        {"name": "Gas Compressor C101", "tag": "C101", "manufacturer": "Siemens Energy", "location": "Gas Compression Station B", "pressure": "120 Bar", "temp": "90C"},
        {"name": "Heat Exchanger E303", "tag": "E303", "manufacturer": "Alfa Laval", "location": "Process Cooling Loop Alpha", "pressure": "12 Bar", "temp": "120C"},
        {"name": "Steam Turbine T502", "tag": "T502", "manufacturer": "General Electric", "location": "Turbine Generator Hall 2", "pressure": "80 Bar", "temp": "480C"},
        {"name": "Distillation Column D104", "tag": "D104", "manufacturer": "Koch-Glitsch", "location": "Fractionation Plant West", "pressure": "5 Bar", "temp": "210C"},
        {"name": "Storage Tank TK401", "tag": "TK401", "manufacturer": "Chicago Bridge & Iron", "location": "Offsite Storage Terminal C", "pressure": "0.1 Bar", "temp": "35C"},
        {"name": "Cooling Water Pump P202", "tag": "P202", "manufacturer": "Kirloskar Pumps", "location": "Auxiliary Utilities Yard", "pressure": "8 Bar", "temp": "28C"},
        {"name": "Chemical Reactor R101", "tag": "R101", "manufacturer": "Pfaudler", "location": "Hydrocracking Complex Unit 1", "pressure": "65 Bar", "temp": "320C"},
        {"name": "Flare Stack F301", "tag": "F301", "manufacturer": "John Zink Hamworthy", "location": "Safety Discharge Zone East", "pressure": "1.5 Bar", "temp": "850C"},
        {"name": "Air Compressor AC401", "tag": "AC401", "manufacturer": "Atlas Copco", "location": "Utility Air Compression Unit", "pressure": "10 Bar", "temp": "45C"},
        {"name": "Fuel Transfer Pump FP302", "tag": "FP302", "manufacturer": "Flowserve", "location": "Fuel Oil Blending Area", "pressure": "15 Bar", "temp": "40C"}
    ]
    
    equipments = []
    for eq in equipments_data:
        entity = Entity(
            name=eq["name"],
            type="Equipment",
            metadata_json={
                "tag_number": eq["tag"],
                "manufacturer": eq["manufacturer"],
                "location": eq["location"],
                "operating_pressure": eq["pressure"],
                "operating_temperature": eq["temp"],
                "last_risk_score": random.uniform(15.0, 75.0)
            }
        )
        db.add(entity)
        db.commit()
        db.refresh(entity)
        entity_service.create_graph_node(db, entity)
        equipments.append(entity)

    # 3. Seed Personnel & Regulations
    eng_john = entity_service.get_or_create_entity(db, "John Doe (Lead Engineer)", "Person", {"role": "Lead Maintenance", "shift": "Day"})
    safety_sarah = entity_service.get_or_create_entity(db, "Sarah Jenkins (Safety Lead)", "Person", {"role": "OHS Manager", "certification": "NEBOSH"})
    auditor_mike = entity_service.get_or_create_entity(db, "Mike Ross (Quality Auditor)", "Person", {"role": "ISO Lead Auditor", "cert": "ISO 9001"})

    reg_factory = entity_service.get_or_create_entity(db, "Factory Act 1948 - Section 21", "Regulation", {"clause": "Fencing of Rotating Machinery"})
    reg_oisd = entity_service.get_or_create_entity(db, "OISD Standard 118", "Regulation", {"clause": "Hydrocarbon Isolation Valve Protocols"})
    reg_peso = entity_service.get_or_create_entity(db, "PESO Rules 2004", "Regulation", {"clause": "Pressure Vessel Safety Clearance"})
    reg_iso_ohs = entity_service.get_or_create_entity(db, "ISO 45001:2018", "Regulation", {"clause": "Hazard Identification & Assessment"})
    reg_iso_qual = entity_service.get_or_create_entity(db, "ISO 9001:2015", "Regulation", {"clause": "Calibration & Traceability"})

    # Link equipments to Regulations and Personnel
    for idx, eq in enumerate(equipments):
        reg = [reg_factory, reg_oisd, reg_peso, reg_iso_ohs, reg_iso_qual][idx % 5]
        entity_service.add_relationship(db, eq, reg, "governed_by", f"Regulatory safety checks under {reg.name}")
        entity_service.add_relationship(db, eq, eng_john, "maintained_by", "Primary engineer assigned to routine PM inspection")
        entity_service.add_relationship(db, eq, safety_sarah, "linked_to", "Safety supervision coordinator")

    # 4. Generate Exactly 15 Safety Procedures (Documents & FAISS chunks)
    procedures_data = [
        ("LOTO Procedure for Boiler B12", "pdf", "Procedure: Lock Out Tag Out rules for Boiler B12 steam pipe isolation. Turn off primary gas fuel intake valve GV-104. Set tag LOTO-B12. Verify pressure reads 0 Bar before opening drainage flange. Safety goggles and heat shield suit mandatory."),
        ("Confined Space Entry Protocol R101", "pdf", "Procedure: Safety procedures for entry into Chemical Reactor R101. Run oxygen concentration scan. Must be between 19.5% and 23.5%. Deploy double fan ventilation. Standby safety watcher John Doe required at manhole."),
        ("Hot Work Permit Guidelines Block 4", "pdf", "Procedure: Rules for welding and open flames in Sector 4. Remove all volatile solvents within 15 meters. Position two dry chemical fire extinguishers next to work zone. Test gas levels for combustible hydrocarbons."),
        ("Chemical Spill Kit SOP Unit 1", "pdf", "Procedure: Emergency response guide for localized chemical leaks. Don chemical splash apron. Apply absorption socks around fluid pooling. Neutralize acid spills using sodium bicarbonate powder."),
        ("Emergency Shutdown System C101", "pdf", "Procedure: Manual shutdown operations for Gas Compressor C101. In event of vibration surge exceeding 12mm/s, press red ESD button on main console. Suction isolation valve SV-101 will close in 3 seconds."),
        ("PPE Policy Guidelines Sector A", "pdf", "Procedure: Mandatory safety gear requirements. Steel-toed boots, high visibility class 3 vest, safety glass ANSI Z87.1. Double hearing protection (plugs and muffs) when inside Compressor Station B."),
        ("Boiler B12 Operations SOP", "pdf", "Procedure: Daily operation and water level checks for Boiler B12. Monitor gauge glass hourly. Flush sediment valves weekly. If pressure spikes past 90 Bar, safety relief valve SV-90 will lift automatically."),
        ("Centrifugal Pump P101 Troubleshooting", "pdf", "Procedure: Pump P101 alignment and seal leakage checks. If leak exceeds 10 drops per minute, shutdown equipment. Re-pack shaft packing rings. Verify bearing casing grease is clean and golden."),
        ("Compressor C101 Maintenance Guide", "pdf", "Procedure: Quarterly maintenance instructions for Siemens Energy Compressor C101. Replace oil filter element. Drain condensed condensate from suction separator. Measure shaft run-out tolerances."),
        ("High Pressure Leak Response Protocol", "pdf", "Procedure: Action plan for gas leaks. Sound warning siren. Evacuate all personnel downwind. Deploy automated water deluge spray to disperse gas cloud. Shutdown adjacent high-voltage lines."),
        ("Fire Suppression System Inspection", "pdf", "Procedure: Maintenance of fire deluge loops. Verify pressure gauge reads 10 Bar. Flush nozzle pipes to prevent mineral scaling. Inspect pressure switches on fire pump controllers."),
        ("Electrical Isolation Standard T502", "pdf", "Procedure: Safe isolating of Turbine Generator T502 electrical bus. Turn off high voltage circuit breaker CB-502. Pull isolation truck assembly. Ground all three phases using earthing stick."),
        ("Elevated Work Safety Regulations", "pdf", "Procedure: Standard fall protection rules. Full body safety harness with double lanyard mandatory for working heights above 1.8 meters. Attach scaffold anchorage points securely."),
        ("H2S Gas Safety Rules West Area", "pdf", "Procedure: Special guidelines for sour gas environments. Personal gas monitors must be worn on collars. If warning chirp sounds (10ppm), immediately don self-contained breathing apparatus (SCBA) mask."),
        ("Scaffolding Safety Checklist Unit 2", "pdf", "Procedure: Scaffolding inspections. Verify base plates are level. Cross bracing must be secured. Install double guardrails and toe boards. Tag scaffolding green for safe operational usage.")
    ]

    for idx, (title, ftype, text) in enumerate(procedures_data):
        doc = Document(
            filename=f"{title.lower().replace(' ', '_')}.pdf",
            file_type=ftype,
            storage_path=f"./uploads/{title.lower().replace(' ', '_')}.pdf",
            processed_status="completed",
            raw_text=text,
            summary=f"Safety guidelines and compliance rules relating to {title}."
        )
        db.add(doc)
        db.commit()
        db.refresh(doc)
        
        # Add to FAISS RAG index
        chunks = [f"--- Page 1 ---\n{text}"]
        rag_service.add_chunks(doc.id, doc.filename, chunks)
        
        # Link procedures to graph
        p_ent = entity_service.get_or_create_entity(db, title, "Document", {"doc_id": doc.id, "type": "Procedure"})
        
        # Find matching equipment to link
        for eq in equipments:
            if eq.name.split()[-1] in title:
                entity_service.add_relationship(db, eq, p_ent, "referenced_in", "Procedural guidelines documentation")

    # Fetch seeded documents
    docs = db.query(Document).all()

    # 5. Generate Exactly 10 Compliance Reports (ComplianceResult)
    compliance_regulations = [
        "Factory Act 1948 - Machinery Fencing",
        "OISD-118 - Petrochemical Safety",
        "PESO Pressure Vessel Code",
        "ISO 45001:2018 - Occupational Health & Safety",
        "ISO 9001:2015 - Quality Standard",
        "OHSAS 18001 - Safety Management",
        "EPA Clean Air Act - Flare Regulations",
        "NFPA 70E - Electrical Safety Standard",
        "OSHA 1910.147 - Lockout/Tagout Standard",
        "ASME Section VIII - Pressure Vessels"
    ]
    for idx in range(10):
        doc = docs[idx % len(docs)]
        reg = compliance_regulations[idx]
        score = random.uniform(70.0, 98.0)
        risk = "Low" if score > 90 else ("Medium" if score > 80 else "High")
        comp = ComplianceResult(
            document_id=doc.id,
            regulation_name=reg,
            compliance_score=round(score, 1),
            missing_requirements=["Absence of bi-annual certification stamp" if score < 85 else "Minor wording layout deviation"],
            recommended_actions=["Update procedure header metadata", "Re-run physical verification inspection"],
            risk_level=risk,
            suggested_corrections=["Re-align section headings to match standard format"],
            auditor_id=auditor_mike.id,
            audit_date=datetime.datetime.utcnow() - datetime.timedelta(days=random.randint(1, 30))
        )
        db.add(comp)
        
        # Graph link
        c_ent = entity_service.get_or_create_entity(db, f"Compliance Audit: {reg}", "Regulation", {"score": round(score, 1)})
        d_ent = db.query(Entity).filter(Entity.name == doc.filename.replace('.pdf','').replace('_',' ').title()).first()
        if d_ent:
            entity_service.add_relationship(db, d_ent, c_ent, "referenced_in", "Regulatory audit evaluation")

    # 6. Generate Exactly 50 Maintenance Reports (MaintenanceRecord)
    maint_types = ["Routine", "Preventive", "Corrective", "Breakdown"]
    findings_list = [
        "Slight seal friction wear noticed. Bearing casing temperature stable.",
        "High vibration frequencies detected in the turbine coupling housing.",
        "Mineral scale accumulation observed in Boiler water feed loop.",
        "Suction separator filter clogged with particulate debris.",
        "Electrical terminal connection showing early sign of thermal corrosion.",
        "O-ring seal fatigue on suction flange pipeline.",
        "Control loop pressure valve response delayed by 1.2 seconds.",
        "Lubrication oil sample shows carbon particulate impurities.",
        "Fencing safety latches loose and vibrating during startup.",
        "Casing bolt torque metrics checked. Two bolts required re-tensioning."
    ]
    actions_list = [
        "Replaced shaft packaging and re-greased ball bearings.",
        "Realigned coupling shaft and scheduled seal overhaul.",
        "Executed acid wash flush on the primary piping loops.",
        "Cleaned vacuum filter screen and drained condensate receiver.",
        "Re-crimped high-voltage wire logs and cleaned contact points.",
        "Installed fluorocarbon gasket and calibrated alarm limits.",
        "Calibrated valve actuator diaphragm and tested trip relay.",
        "Flushed gearbox reservoir and filled with synthetic ISO VG 320 oil.",
        "Tightened safety gate hinge assemblies and locked the panels.",
        "Torqued flange casing fasteners to 180 Nm using pneumatic tool."
    ]

    for idx in range(50):
        eq = equipments[idx % len(equipments)]
        m_type = maint_types[idx % len(maint_types)]
        m_cost = random.uniform(200.0, 5000.0)
        risk = random.uniform(5.0, 95.0)
        rec = MaintenanceRecord(
            equipment_id=eq.id,
            engineer_id=engineer.id,
            date=datetime.datetime.utcnow() - datetime.timedelta(days=random.randint(1, 120)),
            maintenance_type=m_type,
            findings=findings_list[idx % len(findings_list)],
            actions_taken=actions_list[idx % len(actions_list)],
            cost=round(m_cost, 2),
            risk_score=round(risk, 1),
            next_maintenance_date=datetime.datetime.utcnow() + datetime.timedelta(days=random.randint(30, 180))
        )
        db.add(rec)

    # 7. Generate Exactly 30 Inspection Reports (AuditRecord)
    inspection_titles = [
        "Fencing Safety Barrier Inspection", "Boiler Pressure Switch Calibration",
        "ESD Valve Deluge Performance Test", "LOTO Terminal Board Verification",
        "Sector 4 Floor Trench Level Audit", "Combustible Gas Detector Scan",
        "HV Transformer Insulating Oil Test", "Rotating Pump Coupling Shaft Audit",
        "Casing Vibration Signature Check", "Auxiliary Utility Water Line Audit",
        "Flare Ignition Spark System Test", "Control Valve Loop Calibrations",
        "Nitrogen Purge Gas Loop Audit", "Emergency Lighting System Test",
        "SCBA Oxygen Cylinder Level Check", "Scaffold Guardrail Rigging Audit",
        "Petrochemical Deluge Line Test", "Acid Spill Containment Basin Scan",
        "Vapor Recovery Safety Inspection", "Vacuum Relief Valve Calibration",
        "Steam Main Isolating Valve Check", "Bearing Box Mechanical Seal Scan",
        "LOTO Station Padlock Inventory", "Emergency Siren Audibility Test",
        "Grounding Earthing Grid Ground Check", "High Pressure Pipe Wall Scan",
        "Safety Shower Flow Rate Verification", "Exhaust Flue Gas Emissions Check",
        "Hydraulic Power Unit Seal Inspection", "Process Vessel Wall Thickness Scan"
    ]
    
    statuses = ["Passed", "Failed", "Actions Required"]
    for idx in range(30):
        status = statuses[idx % len(statuses)]
        aud = AuditRecord(
            title=inspection_titles[idx],
            description=f"Standard compliance check verification for safety rule alignment in Sector {random.randint(1,5)}.",
            date=datetime.datetime.utcnow() - datetime.timedelta(days=random.randint(1, 60)),
            auditor_id=auditor_mike.id,
            status=status,
            findings=f"Inspection confirmed criteria. Status is {status}. Re-inspect next quarter."
        )
        db.add(aud)

    # 8. Generate Exactly 20 Incident Reports (Incident)
    incident_data = [
        ("Boiler B12 Flame Failure Trip", "Burner control relay failure tripped the primary steam supply line.", "Medium", "Fuel gas pressure fluctuation", "Replaced solenoid actuator switch"),
        ("Compressor C101 Hydrocarbon Snift", "Area sensor detected 15ppm methane gas concentration near compressor casing.", "Critical", "Dry gas seal degradation under pressure spikes", "Upgraded seals to fluorocarbon and adjusted loop alarms"),
        ("Pump P101 Casing Heat Spike", "Centrifugal pump shaft casing reached 95C during high-vibration transfer cycles.", "High", "Mechanical seal dry friction", "Lubricated bearings and adjusted barrier fluid levels"),
        ("T502 Turbine Overspeed Event", "Steam turbine speed controller briefly bypassed limits during system electrical load shed.", "High", "Governor valve sticking", "Polished governor spindle and tested electrical trip solenoid"),
        ("Boiler B12 High Water Level Alarm", "Feedwater regulator loop malfunctioned, triggering emergency bypass valves.", "Medium", "Float sensor corrosion", "Replaced water level monitor assembly"),
        ("Block 4 Welding Spark Event", "Welding sparks ignited residual solvent cleaning rags in local drain pit.", "High", "Poor pre-work area clearance cleaning", "Updated Hot Work permit rules to require isolation blankets"),
        ("TK401 Liquid Level Discrepancy", "Radar gauge telemetry showed sudden 10% volume plunge. Level stabilized.", "Medium", "Telemetry sensor card failure", "Replaced gauge transmitter circuit card"),
        ("R101 Reactor Temperature Excursion", "Catalyst bed temperature spiked 20C past limits during feedstock startup.", "High", "Quench gas control valve sticking", "Flushed valve actuator lines and adjusted control loop gains"),
        ("F301 Flare Pilot Outage", "Strong wind gust extinguished secondary pilot burner. Deluge ignited backup automatically.", "Medium", "Ignitor spark electrode gap wear", "Replaced thermocouple sensor and re-spaced electrodes"),
        ("Utility Air Pressure Drop", "Instrument air loop pressure dropped below 4.5 Bar, tripping cooling control valves.", "High", "Pipe joint fracture near sector manifold", "Isolated leak section and welded steel joint bypass"),
        ("Deluge Deliberate Actuation", "Operator accidentally triggered manual pull-station during routine inspection walk.", "Low", "Absence of protective pull-pin guards", "Installed protective cover shields on all pull boxes"),
        ("Electrical Room Smoke Alarm", "Uninterruptible Power Supply (UPS) battery bank overcharged, triggering smoke detector.", "High", "Battery charger regulator failure", "Replaced charger control board and replaced batteries"),
        ("Elevated Scaffold Slip", "Scaffolder slipped on wet scaffold board. Fall arrested by safety harness lanyard.", "Critical", "Grease slip on board surface", "Enforced daily scaffold surface housekeeping checklist"),
        ("Acid Pump FP302 Packing Leak", "Fuming sulfuric acid drops observed leaking from primary pump packing gland.", "Critical", "Packing gland fastener relaxation", "Tightened bolts and scheduled replacement within 48 hours"),
        ("Boiler B12 Safety Valve Pop", "Steam main pressure spiked, causing mechanical relief valve SV-90 to open.", "High", "Bypass pressure controller lockup", "Reset main pressure control valve parameters"),
        ("Nitrogen Purge Hose Release", "Flexible hose whip checked loose from coupling joint during reactor gas purge.", "Medium", "Worn quick-connect pin coupling", "Mandated whip-check cables on all high pressure air lines"),
        ("T502 High Bearing Vibration", "Lube oil pressure drops caused shaft vibration levels to spike to 8.2 mm/s.", "High", "Auxiliary oil pump failure to start", "Cleaned electrical relay contactors on back-up oil pump"),
        ("Chemical Reactor R101 Relief Trip", "R101 safety rupture disk burst during excessive pressure buildup.", "Critical", "Vent line blockage by catalyst powder", "Cleaned reactor vent nozzles and installed new rupture disk"),
        ("Fuel Line FP302 Flange Mist", "Sprayed diesel mist detected from pipe flange coupling under 15 Bar pressure.", "Medium", "Flange bolts torque relaxation", "Re-torqued flange fasteners and wrapped spray shields"),
        ("LOTO Tag Tampering Incident", "Lock tag removed from utility isolate line breaker before main job sign-off.", "Critical", "Operator confusion on duplicate job IDs", "Enforced strict master control lock register sign-off")
    ]

    for idx, (title, desc, sev, cause, action) in enumerate(incident_data):
        eq = equipments[idx % len(equipments)]
        inc = Incident(
            title=title,
            description=desc,
            date=datetime.datetime.utcnow() - datetime.timedelta(days=random.randint(1, 90)),
            severity=sev,
            status="Resolved",
            equipment_id=eq.id,
            engineer_id=engineer.id,
            root_cause=cause,
            preventive_actions=action
        )
        db.add(inc)
        db.commit()
        db.refresh(inc)
        
        # Link incident to graph
        i_ent = entity_service.get_or_create_entity(db, f"Incident: {title}", "Incident", {"severity": sev, "incident_id": inc.id})
        entity_service.add_relationship(db, eq, i_ent, "caused_by", f"Equipment failure triggered {title}")
        
    db.commit()
    logger.info("Successfully seeded all 125 records!")

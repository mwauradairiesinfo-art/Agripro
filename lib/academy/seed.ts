import type { AcademyLevel, AcademyModuleInput } from "./types";

function moduleSeed(
  module_number: number,
  level: AcademyLevel,
  title: string,
  summary: string,
  learning_outcomes: string[],
  lessons: { title: string; content: string }[],
  assignment: string,
  review_questions: string[],
): AcademyModuleInput {
  return {
    module_number,
    level,
    title,
    slug: title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
    summary,
    learning_outcomes,
    lessons,
    assignment,
    review_questions,
    is_published: false,
  };
}

export const starterModules: AcademyModuleInput[] = [
  moduleSeed(
    1,
    "Foundations",
    "Dairy Farming Foundations",
    "Understand how a dairy enterprise works and decide whether it fits your goals, resources, and local market.",
    [
      "Describe the main activities and income sources in a dairy enterprise.",
      "Assess the land, water, labour, skills, and market access available to you.",
      "Set realistic first-year goals and identify the biggest risks to investigate.",
    ],
    [
      {
        title: "How a dairy farm creates value",
        content: "A dairy enterprise turns feed, water, labour, animal care, and capital into milk and other products. Calves, manure, and breeding stock may add value, but they also require time and money. Profit depends on the relationship between saleable output and the full cost of producing it, not just the price received for milk. Map the daily work and cash flows before deciding how many animals to keep.",
      },
      {
        title: "Matching the enterprise to your resources",
        content: "List reliable resources separately from resources you hope to obtain. Consider land tenure, year-round water, forage supply, labour availability, veterinary access, transport, milk collection, and working capital. A constraint in one area can limit the whole farm: for example, extra cows do not help if feed or a dependable buyer is unavailable. Identify gaps and estimate how you could close them.",
      },
      {
        title: "Setting goals and understanding risk",
        content: "Set a small number of measurable goals for the first year, such as milk volume sold, records maintained, or a reserve fund built. Include risks such as dry seasons, disease, price changes, water interruptions, and family labour competing with other work. For each risk, write an early warning sign and a practical response. Ask experienced farmers and local livestock officers to review assumptions you cannot verify yourself.",
      },
    ],
    "Prepare a one-page dairy-start readiness sheet: list your goals, available resources, missing requirements, likely market, start-up budget range, and three risks with responses. Mark every figure that still needs local verification.",
    [
      "Why should a farm budget include labour, feed, health, and transport rather than only the cost of buying cows?",
      "Name four resources that can limit the number of animals a farm can keep.",
      "How can a dairy farmer make a goal measurable?",
      "Give one example of a farm risk and an early action that could reduce its impact.",
    ],
  ),
  moduleSeed(
    2,
    "Foundations",
    "Farm Planning & Site Selection",
    "Choose and assess a farm site with attention to water, access, land security, drainage, neighbours, and future layout.",
    [
      "Use a checklist to compare potential dairy sites.",
      "Sketch a practical layout that separates clean, animal, and waste-handling areas.",
      "Identify site facts that require advice from local authorities or technical specialists.",
    ],
    [
      {
        title: "Comparing land and access",
        content: "Check who controls the land, how long it can be used, permitted activities, boundaries, and any restrictions before investing in permanent structures. Observe access in both wet and dry weather and estimate the time and cost of moving milk, feed, animals, and supplies. Confirm that the site can connect to reliable services or has a realistic alternative. Do not rely on a verbal promise when land rights or boundaries are uncertain.",
      },
      {
        title: "Water, drainage, and the surroundings",
        content: "Dairy animals need dependable clean water, while washing and cooling also add to farm demand. Find out whether the source remains reliable during dry periods and whether water quality should be tested. Walk the site after rain to note runoff, standing water, erosion, and where effluent could travel. Consider neighbours, roads, flood exposure, wind, shade, and access to veterinary and milk-collection services.",
      },
      {
        title: "Planning zones and future movement",
        content: "On a simple site sketch, show animal housing, feed storage, milking and milk handling, staff access, manure management, water points, and vehicle routes. Keep clean milk handling away from manure and dirty equipment routes. Plan safe animal movement with minimal sharp turns and avoid crossing public or food-handling areas unnecessarily. Leave room for repairs and possible expansion without blocking drainage or access.",
      },
    ],
    "Compare two possible sites using a scored checklist for tenure, water, access, drainage, market distance, services, and expansion. Draw a labelled layout for the stronger site and list three checks to complete before signing an agreement.",
    [
      "Why should land tenure be confirmed before constructing farm buildings?",
      "What are two signs that drainage needs further assessment?",
      "Name three zones that should appear on a basic dairy-farm layout.",
      "How can vehicle and manure routes affect milk hygiene?",
    ],
  ),
  moduleSeed(
    3,
    "Foundations",
    "Dairy Breeds, Genetics & Animal Selection",
    "Choose animals for local conditions, health, temperament, production records, and the feeding system you can sustain.",
    [
      "Compare breed traits without assuming one breed suits every farm.",
      "Use a practical checklist when evaluating a cow or heifer for purchase.",
      "Explain how health, records, and adaptation affect lifetime performance.",
    ],
    [
      {
        title: "Breed choice and local adaptation",
        content: "Breed and cross-breed animals can differ in mature size, heat tolerance, feed needs, milk potential, and management demands. High production potential only creates value when feed, water, housing, health care, and markets can support it. Ask nearby farmers and local livestock professionals which animals perform reliably under similar conditions. Compare performance and lifetime costs rather than choosing by appearance or a breed label alone.",
      },
      {
        title: "Selecting an animal",
        content: "Before purchase, check identification and available breeding, production, vaccination, treatment, and calving records. Observe the animal walking, breathing, eating, and interacting; look for signs that require a qualified person to investigate. Confirm age and pregnancy information with reliable records or professional examination where appropriate. Agree on price, transport, and any health conditions in writing, and avoid rushing a decision because an animal looks impressive.",
      },
      {
        title: "Genetics, records, and replacement decisions",
        content: "Genetic improvement is a long-term process supported by accurate parentage and performance records. Compare animals using traits that matter to your farm, including fertility, udder and teat function, feet and legs, temperament, health history, and milk records. Keep replacement decisions balanced: an animal with good potential still needs suitable feed and care. Seek qualified breeding advice and use reputable services that follow local veterinary guidance.",
      },
    ],
    "Create a comparison sheet for three animals or breed types available in your area. Score adaptation, health history, temperament, fertility information, expected feed needs, and price; note what evidence is missing before making a purchase.",
    [
      "Why might a high-yield animal be unsuitable for a farm with limited forage?",
      "List four records or observations to check before buying an animal.",
      "How do accurate parentage records support genetic improvement?",
      "Why is a professional health assessment useful when purchasing stock?",
    ],
  ),
  moduleSeed(
    4,
    "Planning & Setup",
    "Dairy Nutrition & Feeding Fundamentals",
    "Build a feeding plan around forage, clean water, animal needs, gradual changes, and costs you can monitor.",
    [
      "Describe the roles of forage, water, and supplementary feeds in a dairy ration.",
      "Estimate feed availability and record actual feed use.",
      "Recognize when a ration change needs advice from a qualified animal nutrition professional.",
    ],
    [
      {
        title: "Forage as the foundation",
        content: "Good-quality forage supplies much of the daily feed and supports rumen function. Its quantity and quality change with plant type, maturity, harvest, storage, and season. Observe what animals actually eat and whether refusals, body condition, and milk records change over time. Do not assume that a large feed volume is nutritious; seek local analysis or extension guidance when forage quality is uncertain.",
      },
      {
        title: "Balancing a practical ration",
        content: "Animals need energy, protein, fibre, minerals, and clean water in proportions that vary with age, pregnancy, health, and production. Supplements can address gaps but cannot reliably compensate for poor forage or inadequate water. Introduce feed changes gradually and watch appetite, manure, rumination, body condition, and output. Obtain professional advice for ration formulation, especially for high-producing, sick, or transition animals.",
      },
      {
        title: "Feed budgeting and daily routines",
        content: "Record the quantity and cost of each feed purchased, stored, and offered. Estimate how long current stocks will last and set a reorder point before supplies run out. Keep feed dry, protected from pests and contamination, and separated from chemicals and waste. Consistent feeding and water access help animals settle into a routine and make production changes easier to interpret.",
      },
    ],
    "For one herd group, list each feed, quantity offered, unit cost, and stock on hand. Estimate how many days stock will last, identify one likely ration gap, and note who can advise you before changing the ration.",
    [
      "Why is forage commonly treated as the foundation of a dairy ration?",
      "Name four things to monitor when introducing a feed change.",
      "Why should feed inventories include both quantity and cost?",
      "When should a farmer seek help with ration formulation?",
    ],
  ),
  moduleSeed(
    5,
    "Planning & Setup",
    "Pasture, Fodder & Silage Management",
    "Plan forage production and conservation to reduce seasonal shortages and make feed costs more predictable.",
    [
      "Estimate forage demand across seasons and compare it with land supply.",
      "Describe how cutting stage, handling, and storage influence fodder quality.",
      "Create a forage reserve plan and monitor stored feed.",
    ],
    [
      {
        title: "Planning forage supply",
        content: "Start with herd size, expected daily demand, grazing or cut-and-carry practices, and the length of likely dry periods. Estimate usable yield conservatively because weather, soil, pests, labour, and harvest losses affect what reaches the animals. Match forage species to local soils and climate with advice from agricultural extension staff. Keep a calendar for planting, weed control, harvest, and replanting.",
      },
      {
        title: "Harvesting and conserving fodder",
        content: "Harvest timing affects both yield and feeding value; crops that are too mature may be harder to digest. Drying, chopping, transport, and storage each create possible losses. Silage depends on suitable crop moisture, tight packing, exclusion of air, and an intact cover; spoiled or mouldy material should not be fed. Follow local extension guidance for crop-specific methods and assess stored forage before use.",
      },
      {
        title: "Silage budgeting and stock protection",
        content: "Include land preparation, seed or planting material, labour, transport, storage structures, covering materials, and expected losses in the cost of conserved fodder. Store feed where runoff and pests cannot contaminate it, and label harvest dates and batches. Check reserves regularly and estimate how much remains against the next harvest date. A reserve plan should include a safe alternative if drought or crop failure reduces supply.",
      },
    ],
    "Prepare a seasonal forage calendar for your farm. Estimate the herd's monthly demand, likely forage sources, storage needs, and cost per usable unit; include a contingency for a poor rainy season.",
    [
      "What factors make actual forage yield lower than the field estimate?",
      "Why does silage need air to be excluded during storage?",
      "Name four costs to include when estimating silage cost.",
      "How can a farmer monitor whether forage reserves will last until the next harvest?",
    ],
  ),
  moduleSeed(
    6,
    "Planning & Setup",
    "Housing, Milking Equipment & Farm Layout",
    "Provide safe, comfortable housing and select equipment that fits the herd size, hygiene needs, and maintenance capacity.",
    [
      "Identify housing features that support comfort, cleanliness, and safe movement.",
      "Plan a hygienic flow from animal handling to milk storage.",
      "Compare equipment using whole-life costs and maintenance requirements.",
    ],
    [
      {
        title: "Comfortable and safe housing",
        content: "Housing should give animals adequate space to rest, move, eat, and drink without avoidable competition or injury. Dry resting areas, ventilation, shade, drainage, and regular manure removal support comfort and cleanliness. Inspect floors, gates, rails, and water points for hazards. Local climate, animal size, housing system, and building rules influence design, so confirm dimensions with qualified local advisers before construction.",
      },
      {
        title: "Milking flow and hygiene",
        content: "Design a predictable flow that allows animals to enter and leave calmly and keeps clean milk equipment away from manure and dirty footwear. Provide a clean hand-washing point, appropriate lighting, secure equipment storage, and a way to manage wastewater. Choose a milk handling setup that can be cleaned and maintained consistently. Follow the equipment maker's instructions and applicable milk-handling requirements.",
      },
      {
        title: "Choosing and maintaining equipment",
        content: "Compare equipment by purchase price, capacity, energy or water use, cleaning requirements, spare parts, warranty, and service availability. A cheaper machine can cost more if it is difficult to repair or unsuitable for the farm's scale. Keep a maintenance schedule and record faults, service dates, and replacement parts. Train every operator to use equipment safely and stop using faulty equipment until it is checked.",
      },
    ],
    "Draw a simple movement plan for animals, workers, feed, and milk. List the equipment needed now, equipment that can wait, cleaning requirements, and a source for spare parts or repairs.",
    [
      "How do dry resting areas and good drainage support animal welfare?",
      "Why should clean milk routes be separated from manure handling?",
      "Name four whole-life costs to compare when selecting equipment.",
      "What should a farmer do when milking equipment appears faulty?",
    ],
  ),
  moduleSeed(
    7,
    "Herd & Farm Management",
    "Animal Health, Biosecurity & Welfare",
    "Build daily observation and prevention routines, keep health records, and involve qualified animal-health professionals early.",
    [
      "Use a consistent routine to notice changes in animal behaviour and condition.",
      "Apply practical farm biosecurity and hygiene measures.",
      "Record health events and know when to contact a veterinarian or livestock professional.",
    ],
    [
      {
        title: "Daily observation and early action",
        content: "Observe each animal's appetite, water intake, movement, breathing, demeanour, manure, and interaction with the herd. Compare changes with that animal's normal pattern rather than relying only on a quick glance. Record what you notice, when it began, and any action taken. Seek timely veterinary help for concerning or worsening signs; do not delay care while trying unverified treatments.",
      },
      {
        title: "Biosecurity on a working farm",
        content: "Biosecurity reduces the chance of disease entering or spreading between animals. Limit unnecessary visitors, provide clean footwear or protective clothing, clean shared equipment, and isolate incoming or sick animals according to professional advice. Keep feed and water protected from contamination and dispose of waste safely. Adapt measures to local disease risks with guidance from veterinary and government livestock services.",
      },
      {
        title: "Health records and responsible treatment",
        content: "For every health event, record the animal identity, date, observations, professional advice, treatment details, and follow-up. Follow medicine labels and veterinary instructions, including any milk or meat withdrawal period, and do not guess a dose or reuse leftover medicine. Store medicines securely and check expiry dates. Good records help identify recurring issues and support responsible decisions.",
      },
    ],
    "Create a one-week health observation sheet for five animals. Add a visitor and equipment hygiene checklist, plus the contact details of a qualified local animal-health professional.",
    [
      "Why is it useful to compare an animal with its usual behaviour?",
      "Name three ways visitors or shared equipment can spread disease.",
      "What details should be recorded after a health event?",
      "Why must medicine withdrawal instructions be followed?",
    ],
  ),
  moduleSeed(
    8,
    "Herd & Farm Management",
    "Breeding, Calving & Replacement Management",
    "Use accurate breeding records and planned support to manage service, pregnancy, calving preparation, and replacements.",
    [
      "Keep a breeding record that supports timely follow-up.",
      "Explain why pregnancy checks and calving plans need qualified support.",
      "Plan replacement animals around herd goals, health, and available feed.",
    ],
    [
      {
        title: "Breeding events and records",
        content: "Record detected heat, service date, sire or semen identification where available, and the person who performed the work. Use a calendar or herd record system to flag expected follow-ups rather than relying on memory. Confirm breeding and pregnancy information using reliable examination and professional guidance. Accurate dates help plan labour, nutrition, and future calving support.",
      },
      {
        title: "Preparing for calving",
        content: "A calving plan identifies expected dates, a clean and safe area, responsible observers, emergency contacts, and arrangements for the calf and cow after birth. Watch for changes without disturbing the animal unnecessarily. Difficult or prolonged labour, an unwell cow, or a calf in distress requires prompt professional help. Do not attempt procedures beyond your training.",
      },
      {
        title: "Raising replacements responsibly",
        content: "Replacement planning considers herd size, age structure, fertility, health, and the cost of rearing young stock. Calves and heifers need clean water, suitable feed, comfortable housing, and routine monitoring appropriate to their age. Track growth and health with records rather than selecting replacements only by appearance. Compare raising a replacement with purchasing an animal while accounting for risk and local conditions.",
      },
    ],
    "Build a 12-month breeding and calving calendar for a sample herd. Include event dates, planned record checks, expected calving windows, replacement goals, and professional contacts for urgent support.",
    [
      "Which breeding details should be recorded after service?",
      "Why should expected calving dates be treated as planning guides rather than guarantees?",
      "Name three elements of a practical calving plan.",
      "What factors should influence replacement-heifer numbers?",
    ],
  ),
  moduleSeed(
    9,
    "Herd & Farm Management",
    "Milk Hygiene, Quality & Cold Chain",
    "Protect milk quality through clean routines, suitable handling, prompt cooling, traceability, and buyer requirements.",
    [
      "Map the steps where milk can be contaminated or quality can deteriorate.",
      "Apply a consistent cleaning and handling routine.",
      "Keep records that support quality checks, collection, and traceability.",
    ],
    [
      {
        title: "Clean milk from animal to container",
        content: "Clean milk handling begins with healthy animals, clean hands, a clean milking area, and equipment that is washed and stored correctly. Follow a consistent routine recommended by local dairy authorities and the equipment manufacturer. Keep milk containers covered and away from dust, manure, chemicals, and animals. Separate milk that should not enter the food supply in line with veterinary and buyer instructions.",
      },
      {
        title: "Cooling, storage, and transport",
        content: "Milk quality can deteriorate quickly when handling is delayed or temperature control is inadequate. Understand the collection centre or processor's accepted time, temperature, container, and testing requirements. Maintain cooling equipment as instructed and plan collection or transport before milking begins. Never mix questionable milk with good milk to hide a quality problem.",
      },
      {
        title: "Quality records and buyer communication",
        content: "Record milking dates, quantities, collection times, rejected volumes, test results, and any issue that affected quality. Ask the buyer what standards, sampling methods, and containers are required, and keep evidence of training or corrective action where useful. Review rejection reasons to find patterns such as delays, cleaning gaps, or equipment faults. Good traceability supports prompt problem-solving and fair payment discussions.",
      },
    ],
    "Create a milk-quality checklist from preparation through collection. Include cleaning steps based on local and manufacturer guidance, collection deadlines, record fields, and a response for a rejected or suspect batch.",
    [
      "Name three points where milk can become contaminated.",
      "Why should cooling and collection arrangements be planned before milking?",
      "What records help investigate a rejected milk delivery?",
      "Why should suspect milk not be mixed with a good batch?",
    ],
  ),
  moduleSeed(
    10,
    "Business & Growth",
    "Dairy Records, Farm Finance & Profitability",
    "Turn farm records into budgets and practical decisions about cash flow, costs, production, and investment.",
    [
      "Separate farm income, operating costs, and investment costs in records.",
      "Prepare a simple cash-flow forecast and compare it with actual results.",
      "Use production and cost indicators to identify questions for action.",
    ],
    [
      {
        title: "Records that support decisions",
        content: "Record milk sold, animals, feed used, health events, labour, purchases, sales, and unpaid obligations consistently. Use dates, quantities, units, and receipts where available so figures can be checked later. Separate household spending from farm transactions to understand the enterprise more clearly. A simple paper book or spreadsheet is useful when it is complete and updated regularly.",
      },
      {
        title: "Budgeting and cash flow",
        content: "A budget estimates income and expenses for a period; a cash-flow forecast shows when money is expected to arrive and leave. Dairy costs can occur before milk income, and seasonal feed purchases may create short-term pressure even when a farm is viable over a year. Include irregular repairs, animal-health costs, transport, loan payments, and a reserve. Compare actual results with estimates and explain major differences.",
      },
      {
        title: "Interpreting profitability indicators",
        content: "Useful comparisons include milk per cow, feed cost per litre, income against total costs, and the proportion of animals producing. Indicators are prompts for investigation, not proof of a single cause. Check record quality and compare periods with similar herd size, season, and prices. Before investing, test how the plan changes if milk price falls, feed cost rises, or output is delayed.",
      },
    ],
    "Build a three-month cash-flow forecast for a sample dairy enterprise. Compare the forecast with actual or assumed results, calculate feed cost per litre if data is available, and list two actions supported by the figures.",
    [
      "How is a cash-flow forecast different from an annual budget?",
      "Name four costs that are often forgotten in a farm budget.",
      "Why should indicators be interpreted alongside records and seasonal context?",
      "What is one way to test whether a proposed investment is sensitive to price changes?",
    ],
  ),
  moduleSeed(
    11,
    "Business & Growth",
    "Milk Marketing, Cooperatives & Value Addition",
    "Compare milk-market channels and assess buyer terms, quality requirements, payment reliability, and value-addition rules.",
    [
      "Compare milk buyers using transparent quality, price, service, and payment criteria.",
      "Understand how cooperatives and collection centres may support market access.",
      "Identify food-safety and regulatory checks needed before adding value to milk.",
    ],
    [
      {
        title: "Choosing and evaluating a market",
        content: "Compare buyers by collection reliability, quality testing, accepted volumes, transport, payment timing, deductions, and dispute procedures. Ask for current terms in writing and speak with farmers who already supply the buyer. A high advertised price may not produce the best net return if transport or rejection costs are high. Maintain more than one lawful market option where practical, while meeting all buyer agreements.",
      },
      {
        title: "Working with cooperatives and collection centres",
        content: "A cooperative or collection centre may coordinate collection, testing, training, inputs, and payment, but services and rules vary. Understand membership requirements, fees, governance, quality standards, weighing procedures, and how complaints are handled. Keep delivery receipts and reconcile them with your own records. Participate in meetings and ask for clear information on deductions and payment schedules.",
      },
      {
        title: "Value addition and compliance",
        content: "Processing milk into products may improve market options but introduces food-safety, equipment, packaging, labour, storage, licensing, and marketing costs. Before investing, verify local public-health, dairy, labelling, and business requirements with the responsible authorities. Test demand and calculate a realistic margin after losses and distribution. Never sell a food product until you can meet required hygiene and safety controls.",
      },
    ],
    "Compare two local milk-market options in a table. Include net price after costs, payment reliability, quality rules, transport, and complaint process. If considering value addition, list the local approvals and food-safety controls to verify first.",
    [
      "Why is net return more useful than an advertised milk price alone?",
      "Name four terms to understand before joining a cooperative or collection centre.",
      "What records help reconcile milk deliveries and payments?",
      "Why should local food-safety and licensing requirements be checked before processing milk?",
    ],
  ),
  moduleSeed(
    12,
    "Business & Growth",
    "Dairy Farm Business Plan & Sustainable Growth",
    "Bring the course together in a practical farm plan with verified assumptions, staged investment, risk controls, and measurable milestones.",
    [
      "Assemble a farm plan covering site, herd, feed, health, operations, market, and finance.",
      "Test the plan against changes in production, prices, and costs.",
      "Set staged milestones and monitoring measures for responsible growth.",
    ],
    [
      {
        title: "Building the plan from evidence",
        content: "A usable plan links the farmer's goals with site conditions, land and water, herd size, housing, feed, labour, animal health, records, and market access. Support each important number with a quote, local observation, or clearly labelled assumption. Include who will perform daily tasks and who can provide technical support. Keep the plan concise enough to review and update as conditions change.",
      },
      {
        title: "Testing costs, risks, and alternatives",
        content: "Prepare conservative, expected, and stronger scenarios for milk output, price, feed cost, and timing. Check whether working capital is sufficient if sales begin later than expected or a dry season raises feed costs. Identify risks, early warning signs, responsible people, and practical responses. Compare alternatives such as starting with fewer animals, leasing, or delaying equipment purchases.",
      },
      {
        title: "Staged growth and accountability",
        content: "Set milestones that must be met before expanding, such as reliable water, forage reserves, accurate records, consistent milk quality, and a positive operating cash position. Review progress monthly and update budgets using actual prices and quantities. Protect animal welfare and household resilience while growing; more animals are not automatically a better result. Share the plan with family, lenders, buyers, and advisers as appropriate.",
      },
    ],
    "Final project: submit a dairy farm business plan with a site sketch, target herd, breed-selection criteria, forage and water plan, housing and equipment list, health and breeding routines, market comparison, start-up budget, three-month cash-flow forecast, risk register, and first-year milestones. Label all assumptions and obtain local verification for prices, land, veterinary requirements, and regulations.",
    [
      "Which sections should be linked in a complete dairy farm plan?",
      "Why should a plan include more than one financial scenario?",
      "Name three readiness milestones that should be considered before herd expansion.",
      "Which assumptions in a farm plan should be verified locally before investment?",
    ],
  ),
];

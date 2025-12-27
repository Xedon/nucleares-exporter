export type Labels = Record<string, string>;

export function extractLabels(variableName: string): Labels {
  const labels: Labels = {};

  // Extract fuel bay number: CORE_FUEL_3_TEMPERATURE -> bay: "3"
  const fuelMatch = variableName.match(/FUEL_(\d+)/);
  if (fuelMatch) {
    labels.bay = fuelMatch[1];
    const metricPart = variableName.split(`FUEL_${fuelMatch[1]}_`)[1];
    if (metricPart) {
      labels.metric = metricPart.toLowerCase();
    }
    return labels;
  }

  // Extract pump info: COOLANT_CORE_CIRCULATION_PUMP_0_SPEED
  const pumpMatch = variableName.match(/(\w+)_PUMP_(\d+)_(\w+)/);
  if (pumpMatch) {
    const pumpType = pumpMatch[1].toLowerCase();
    if (pumpType.includes("circulation")) {
      labels.type = "circulation";
    }
    labels.loop = pumpMatch[2];
    labels.metric = pumpMatch[3].toLowerCase();
    return labels;
  }

  // Extract rod bank: ROD_BANK_POS_A_ACTUAL -> bank: "A"
  const rodMatch = variableName.match(/ROD_BANK_POS_([A-Z])_(\w+)/);
  if (rodMatch) {
    labels.bank = rodMatch[1];
    labels.metric = `position_${rodMatch[2].toLowerCase()}`;
    return labels;
  }

  return labels;
}

export function getMetricGroup(variableName: string): string {
  const name = variableName.toUpperCase();

  if (name.startsWith("GAME_") || name === "TIME" || name === "TIME_STAMP") {
    return "nucleares_game";
  }

  if (name.startsWith("CORE_FUEL")) {
    return "nucleares_fuel";
  }

  if (name.startsWith("CORE_")) {
    return "nucleares_core";
  }

  if (name.includes("COOLANT") || name.includes("PUMP")) {
    return "nucleares_coolant";
  }

  if (name.startsWith("ROD_")) {
    return "nucleares_rod";
  }

  if (name.includes("STEAM")) {
    return "nucleares_steam";
  }

  if (name.includes("TURBINE")) {
    return "nucleares_turbine";
  }

  if (name.includes("VALVE")) {
    return "nucleares_valve";
  }

  if (
    name.includes("RADIATION") ||
    name.includes("IODINE") ||
    name.includes("XENON")
  ) {
    return "nucleares_radiation";
  }

  if (name.includes("CHEM") || name.includes("BORON")) {
    return "nucleares_chemistry";
  }

  if (name.includes("EMERGENCY")) {
    return "nucleares_emergency";
  }

  return "nucleares_system";
}

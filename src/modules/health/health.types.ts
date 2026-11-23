export interface HealthInfo {
  status: "UP";
  timestamp: string;
}

export interface HealthQuery {
  format: "json" | "text";
}

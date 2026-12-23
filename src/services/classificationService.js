const VENDOR_CATEGORIES = {
  'AWS': 'cloud', 'Google Cloud': 'cloud', 'Azure': 'cloud', 'DigitalOcean': 'cloud',
  'Datadog': 'monitoring', 'New Relic': 'monitoring', 'Grafana': 'monitoring', 'PagerDuty': 'monitoring',
  'Snowflake': 'data', 'BigQuery': 'data', 'Databricks': 'data', 'Redshift': 'data',
  'Confluent': 'streaming', 'Kafka': 'streaming',
  'MongoDB': 'database', 'PostgreSQL': 'database', 'Redis': 'database', 'CockroachDB': 'database',
  'HashiCorp': 'devops', 'GitLab': 'devops', 'GitHub': 'devops', 'CircleCI': 'devops',
  'Elastic': 'search', 'Algolia': 'search',
  'Cloudflare': 'cdn', 'Fastly': 'cdn', 'Akamai': 'cdn',
  'CrowdStrike': 'security', 'Okta': 'security', 'Auth0': 'security',
};

const COST_CENTER_RULES = {
  cloud: 'CC-INFRA',
  monitoring: 'CC-OPS',
  data: 'CC-DATA',
  streaming: 'CC-DATA',
  database: 'CC-INFRA',
  devops: 'CC-ENG',
  search: 'CC-ENG',
  cdn: 'CC-INFRA',
  security: 'CC-SEC',
};

/** Category and cost centre for the suppliers we know. Nothing is assigned to the others. */
function classify(vendorName) {
  const category = VENDOR_CATEGORIES[vendorName] || null;
  return { category, costCenter: COST_CENTER_RULES[category] || null };
}

module.exports = { classify, VENDOR_CATEGORIES };

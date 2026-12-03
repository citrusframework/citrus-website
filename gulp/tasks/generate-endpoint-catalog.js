const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');

const SITE_DIR = 'target/site';

function findCatalogFile(schemasDir) {
  const citrusDir = path.join(schemasDir, 'org', 'citrusframework', 'schema', 'citrus');
  if (!fs.existsSync(citrusDir)) return null;

  const versions = fs.readdirSync(citrusDir).filter(d =>
    fs.statSync(path.join(citrusDir, d)).isDirectory()
  );
  if (versions.length === 0) return null;

  const version = versions.sort().pop();
  const catalogFile = path.join(citrusDir, version, 'citrus-catalog-aggregate-endpoints.json');
  if (!fs.existsSync(catalogFile)) return null;

  return { catalogFile, version };
}

function parseProperties(propertiesSchema) {
  const properties = [];
  if (!propertiesSchema || !propertiesSchema.properties) return properties;

  for (const [propName, prop] of Object.entries(propertiesSchema.properties)) {
    let propGroup = 'common';
    if (prop['$comment']) {
      const match = prop['$comment'].match(/group:(\w+)/);
      if (match) propGroup = match[1];
    }

    let propType = prop.type || 'object';
    if (prop.type === 'array' && prop.items) {
      propType = `array[${prop.items.type || 'object'}]`;
    }

    properties.push({
      name: propName,
      title: prop.title || propName,
      type: propType,
      description: prop.description || '',
      group: propGroup,
    });
  }

  properties.sort((a, b) => {
    const groupOrder = ['common', 'security', 'errorHandling', 'intercept', 'advanced'];
    const aIdx = groupOrder.indexOf(a.group);
    const bIdx = groupOrder.indexOf(b.group);
    const aOrder = aIdx >= 0 ? aIdx : groupOrder.length;
    const bOrder = bIdx >= 0 ? bIdx : groupOrder.length;
    if (aOrder !== bOrder) return aOrder - bOrder;
    return a.name.localeCompare(b.name);
  });

  return properties;
}

function escapeYaml(str) {
  if (!str) return '';
  return str.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function loadExtraData() {
  const extraPath = path.resolve(SITE_DIR, '_data', 'endpoints.yml');
  if (!fs.existsSync(extraPath)) return { groups: {}, endpoints: [] };
  return yaml.load(fs.readFileSync(extraPath, 'utf8')) || { groups: {}, endpoints: [] };
}

function deriveBadges(endpoints) {
  const badges = new Set();
  for (const ep of endpoints) {
    const name = (ep.name || '').toLowerCase();
    if (name.includes('client')) badges.add('Client');
    if (name.includes('server')) badges.add('Server');
    if (name.includes('asynchronous') || name.includes('async')) badges.add('Async');
    if (name.includes('synchronous') || name.includes('sync')) badges.add('Sync');
  }
  return Array.from(badges);
}

function generateDetailPage(endpoint, groupMeta) {
  let fm = '---\n';
  fm += `layout: endpoint-detail\n`;
  fm += `title: "${escapeYaml(endpoint.title)}"\n`;
  fm += `endpoint_name: "${escapeYaml(endpoint.name)}"\n`;
  fm += `endpoint_group: "${escapeYaml(endpoint.group)}"\n`;
  fm += `endpoint_group_title: "${escapeYaml(groupMeta.title || endpoint.group)}"\n`;
  fm += `endpoint_module: "${escapeYaml(endpoint.module)}"\n`;
  fm += `endpoint_version: "${escapeYaml(endpoint.version)}"\n`;
  fm += `endpoint_description: "${escapeYaml(endpoint.description)}"\n`;

  const icon = groupMeta.icon;
  if (icon) {
    if (icon.fa) fm += `endpoint_icon_fa: "${icon.fa}"\n`;
    if (icon.img) fm += `endpoint_icon_img: "${icon.img}"\n`;
  }

  fm += `permalink: /endpoints/catalog/${endpoint.name}/\n`;

  if (endpoint.properties && endpoint.properties.length > 0) {
    fm += 'endpoint_properties:\n';
    for (const prop of endpoint.properties) {
      fm += `  - name: "${escapeYaml(prop.name)}"\n`;
      fm += `    title: "${escapeYaml(prop.title)}"\n`;
      fm += `    type: "${escapeYaml(prop.type)}"\n`;
      fm += `    description: "${escapeYaml(prop.description)}"\n`;
      fm += `    group: "${escapeYaml(prop.group)}"\n`;
    }
  }

  fm += '---\n';
  return fm;
}

function generateEndpointCatalog() {
  const schemasDir = path.resolve('target/schemas');
  const result = findCatalogFile(schemasDir);

  if (!result) {
    console.log('No endpoint catalog found in target/schemas — skipping catalog generation');
    return;
  }

  const { catalogFile, version } = result;
  console.log(`Reading endpoint catalog from ${catalogFile} (version ${version})`);

  const catalog = JSON.parse(fs.readFileSync(catalogFile, 'utf8'));
  const extra = loadExtraData();

  // Extract testEndpointGroup entries from catalog (available in 5.3.0+)
  const catalogGroups = {};
  for (const [key, entry] of Object.entries(catalog)) {
    if (entry.kind === 'testEndpointGroup') {
      catalogGroups[entry.name || key] = {
        title: entry.title,
        description: entry.description,
      };
    }
  }

  // Build group metadata: extra YAML is the base, catalog groups enrich it
  const groupMeta = {};
  for (const [name, meta] of Object.entries(extra.groups || {})) {
    groupMeta[name] = { ...meta };
  }
  for (const [name, meta] of Object.entries(catalogGroups)) {
    if (!groupMeta[name]) {
      groupMeta[name] = {};
    }
    if (!groupMeta[name].title) groupMeta[name].title = meta.title;
    if (!groupMeta[name].description) groupMeta[name].description = meta.description;
  }

  // Build endpoints from catalog (kind=testEndpoint or legacy entries without kind=testEndpointGroup)
  const endpoints = [];
  for (const [key, entry] of Object.entries(catalog)) {
    if (entry.kind === 'testEndpointGroup') continue;

    const groupName = entry.group || 'other';
    if (!groupMeta[groupName]) {
      groupMeta[groupName] = { title: groupName };
    }

    endpoints.push({
      name: key,
      title: entry.title,
      description: entry.description,
      group: groupName,
      module: entry.module,
      version: entry.version || version,
      properties: parseProperties(entry.propertiesSchema),
    });
  }

  // Add extra endpoints
  for (const extraEndpoint of (extra.endpoints || [])) {
    const existing = endpoints.find(e => e.name === extraEndpoint.name);
    if (!existing) {
      endpoints.push({
        name: extraEndpoint.name,
        title: extraEndpoint.title,
        description: extraEndpoint.description,
        group: extraEndpoint.group,
        module: extraEndpoint.module || '',
        version: extraEndpoint.version || version,
        properties: [],
      });
    }
  }

  endpoints.sort((a, b) => a.group.localeCompare(b.group) || a.name.localeCompare(b.name));

  // Build groups array with nested endpoints
  const groupMap = {};
  for (const endpoint of endpoints) {
    if (!groupMap[endpoint.group]) {
      groupMap[endpoint.group] = [];
    }
    groupMap[endpoint.group].push({
      name: endpoint.name,
      title: endpoint.title,
      description: endpoint.description,
      module: endpoint.module,
      propertyCount: endpoint.properties ? endpoint.properties.length : 0,
    });
  }

  // Include groups from extra YAML that have no endpoints (e.g. sql, knative)
  for (const [name, meta] of Object.entries(groupMeta)) {
    if (!groupMap[name] && meta.featured) {
      groupMap[name] = [];
    }
  }

  const groups = Object.keys(groupMap).map(name => {
    const meta = groupMeta[name] || {};
    const group = {
      name,
      title: meta.title || name,
      description: meta.description || '',
      endpoints: groupMap[name] || [],
    };
    if (meta.icon) group.icon = meta.icon;
    if (meta.featured) group.featured = true;
    if (meta.sort_order != null) group.sort_order = meta.sort_order;
    if (meta.samples) group.samples = meta.samples;

    const badges = meta.badges || deriveBadges(group.endpoints);
    if (badges.length > 0) group.badges = badges;

    return group;
  });

  groups.sort((a, b) => {
    const aOrder = a.sort_order != null ? a.sort_order : 1000;
    const bOrder = b.sort_order != null ? b.sort_order : 1000;
    if (aOrder !== bOrder) return aOrder - bOrder;
    return a.name.localeCompare(b.name);
  });

  // Write YAML data file
  const dataDir = path.resolve(SITE_DIR, '_data');
  fs.mkdirSync(dataDir, { recursive: true });

  const dataPayload = { version, groups };
  fs.writeFileSync(
    path.join(dataDir, 'endpoints_catalog.yml'),
    yaml.dump(dataPayload, { lineWidth: 120, noRefs: true, sortKeys: false })
  );
  console.log(`Generated _data/endpoints_catalog.yml (${endpoints.length} endpoints in ${groups.length} groups)`);

  // Generate individual detail pages
  const catalogDir = path.resolve(SITE_DIR, 'endpoints', 'catalog');
  fs.mkdirSync(catalogDir, { recursive: true });

  for (const endpoint of endpoints) {
    const meta = groupMeta[endpoint.group] || {};
    const filePath = path.join(catalogDir, `${endpoint.name}.html`);
    fs.writeFileSync(filePath, generateDetailPage(endpoint, meta));
  }
  console.log(`Generated ${endpoints.length} endpoint detail pages`);
}

module.exports = generateEndpointCatalog;

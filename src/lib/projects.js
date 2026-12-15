export const typeLabels = {
  warehouse: 'Warehouse',
  residential: 'Residential',
  renovation: 'Renovation',
  'civil-works': 'Civil works',
  fabrication: 'Fabrication',
};

/** Year text for cards: "2022 to 2023", or "From 2022" when there is no end year. */
export function yearLabel(data) {
  return data.endYear && data.endYear !== data.startYear
    ? `${data.startYear} to ${data.endYear}`
    : data.endYear
      ? String(data.startYear)
      : `From ${data.startYear}`;
}

export function sortProjects(entries) {
  return [...entries].sort((a, b) => a.data.order - b.data.order);
}

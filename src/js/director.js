export function computeSectionRollNumbers(enrollments = []) {
  const bySection = new Map();

  enrollments.forEach((enr) => {
    const key = `${enr.academic_year_id || ""}::${enr.grade_id || ""}::${enr.section_id || ""}`;
    const list = bySection.get(key) || [];
    list.push(enr);
    bySection.set(key, list);
  });

  const rollMap = new Map();

  bySection.forEach((list) => {
    const sorted = [...list].sort((a, b) => {
      const nameA = `${a.students?.first_name || ""} ${a.students?.last_name || ""}`.trim().toLowerCase();
      const nameB = `${b.students?.first_name || ""} ${b.students?.last_name || ""}`.trim().toLowerCase();
      if (nameA !== nameB) return nameA.localeCompare(nameB);
      return String(a.students?.student_code || "").localeCompare(String(b.students?.student_code || ""));
    });

    sorted.forEach((enr, index) => {
      rollMap.set(enr.id, index + 1);
    });
  });

  return rollMap;
}

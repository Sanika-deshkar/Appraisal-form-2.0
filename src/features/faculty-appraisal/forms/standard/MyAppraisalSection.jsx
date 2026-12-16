import StandardMyAppraisal from "./StandardMyAppraisal";
import { useEffect, useState } from 'react';
import { isLegacyTwoPartAcademicYear } from './legacyPreviousYearReportUtils';
import { FORM_TYPES, formTypeForSchool } from "../../../../constants/formRouting";
import { useSchools } from "../../../../services/schoolsService";
import { api } from "../../../../services/api";
import CreativeMyAppraisalSection from "../CreativeSchool/CreativeMyAppraisalSection";
import { getSchoolByValue } from "../../../../constants/universityHierarchy";
import { getActiveAcademicYear } from "../../../../auth/session";
import AssignedSchemaPreview from "../../components/AssignedSchemaPreview";
import SchemaPreviewOverview from "../../components/SchemaPreviewOverview";

const IGNORED_META_KEYS = new Set(['sectionSaveStatus', 'academicYear', 'ay', 'form_family']);

function resolveSnapshotFormFamily(payload) {
  if (!payload || typeof payload !== 'object') return null;

  const explicit = String(
    payload.form_family ||
    payload.totals?.form_family ||
    payload.form?.form_family ||
    ''
  ).trim();

  if (explicit) {
    return explicit.startsWith('custom_') ? explicit : '__builtin__';
  }

  const formObj = payload.form && typeof payload.form === 'object' ? payload.form : null;
  if (formObj) {
    const keys = Object.keys(formObj);
    for (const key of keys) {
      const match = key.match(/^(custom_.+?)_s_/);
      if (match && match[1]) {
        return match[1];
      }
    }
    const hasBuiltinData = keys.some((k) => !IGNORED_META_KEYS.has(k));
    if (hasBuiltinData || payload.submitted) {
      return '__builtin__';
    }
  } else if (payload.submitted) {
    return '__builtin__';
  }

  return null;
}

export default function MyAppraisalSection({
  sectionTab,
  onSectionTabChange,
  defaultDesignation = "",
  defaultAcademicYear,
  titleNameFallback = "Faculty",
  subtitleSeparator = ".",
}) {
  useSchools();
  const [selectedYear, setSelectedYear] = useState(defaultAcademicYear || getActiveAcademicYear());
  const [progress, setProgress] = useState(null);
  const [snapshotForm, setSnapshotForm] = useState({ year: null, resolved: null, loading: false });

  useEffect(() => {
    const sync = (event) => setSelectedYear(event.detail?.academicYear || getActiveAcademicYear());
    window.addEventListener('academicYearChanged', sync);
    return () => window.removeEventListener('academicYearChanged', sync);
  }, []);

  const school = sessionStorage.getItem("school") || sessionStorage.getItem("schoolName") || "";
  const previewYear = selectedYear;
  const isLegacyYear = isLegacyTwoPartAcademicYear(previewYear);

  useEffect(() => {
    let cancelled = false;
    if (isLegacyYear || !previewYear) {
      setSnapshotForm({ year: previewYear, resolved: null, loading: false });
      return () => { cancelled = true; };
    }

    setSnapshotForm({ year: previewYear, resolved: null, loading: true });
    api.get('/appraisal/snapshot', { params: { academic_year: previewYear } })
      .then((res) => {
        if (cancelled) return;
        const payload = res?.payload ?? res ?? null;
        setSnapshotForm({
          year: previewYear,
          resolved: resolveSnapshotFormFamily(payload),
          loading: false,
        });
      })
      .catch(() => {
        if (cancelled) return;
        setSnapshotForm({ year: previewYear, resolved: null, loading: false });
      });

    return () => { cancelled = true; };
  }, [previewYear, school, isLegacyYear]);

  const formType = formTypeForSchool(school);
  const config = getSchoolByValue(school);
  // Do not briefly mount an editable built-in form while assignment data loads.
  if (school && !config) {
    return <div role="status" style={{ padding: 20 }}>Waiting for your school assignment. If this persists, reload the page or check access to the schools service.</div>;
  }
  if (!isLegacyYear && previewYear && (snapshotForm.loading || snapshotForm.year !== previewYear)) {
    return <div role="status" style={{ padding: 20 }}>Loading appraisal form for {previewYear}…</div>;
  }

  const schoolAssignment = config?.defaultForm || config?.formVariant || '';
  const effectiveAssignment =
    snapshotForm.resolved === '__builtin__'
      ? ''
      : (snapshotForm.resolved || schoolAssignment);

  // Opt-in dynamic schema renderer; historical years stick to their saved form_family.
  if (effectiveAssignment.startsWith('custom_') && !isLegacyYear) {
    return <SchemaPreviewOverview key={`${school}:${effectiveAssignment}:${previewYear}`} school={school} academicYear={previewYear} progress={progress?.academicYear === previewYear && progress?.assignment === effectiveAssignment ? progress : null}><AssignedSchemaPreview assignment={effectiveAssignment} school={school} academicYear={previewYear} sectionTab={sectionTab} onSectionTabChange={onSectionTabChange} onProgressChange={setProgress} /></SchemaPreviewOverview>;
  }

  if (formType === FORM_TYPES.MEDIA_COMM || formType === FORM_TYPES.DESIGN_ARTS) {
    return (
      <CreativeMyAppraisalSection
        sectionTab={sectionTab}
        onSectionTabChange={onSectionTabChange}
        defaultDesignation={defaultDesignation}
        defaultAcademicYear={selectedYear}
      />
    );
  }

  return (
    <StandardMyAppraisal
      sectionTab={sectionTab}
      onSectionTabChange={onSectionTabChange}
      defaultDesignation={defaultDesignation}
      defaultAcademicYear={selectedYear}
      titleNameFallback={titleNameFallback}
      subtitleSeparator={subtitleSeparator}
    />
  );
}

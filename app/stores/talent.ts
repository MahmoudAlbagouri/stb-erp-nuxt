// stores/talent.ts — إدارة المواهب: تقييم الأداء، التدريب، التوظيف
import { defineStore } from "pinia";
import { ref } from "vue";
import { useApi } from "../composables/useApi";
import type {
  CandidateInput,
  CourseCancelReason,
  CourseInput,
  CycleInput,
  EnrollmentResultPayload,
  JobCandidate,
  JobOpening,
  MoveCandidatePayload,
  OpeningCloseReason,
  OpeningInput,
  OpeningStatus,
  PerformanceReview,
  ReviewCycle,
  ReviewStatus,
  SaveReviewPayload,
  TrainingCourse,
  TrainingEnrollment,
} from "@/types/talent";

export const useTalentStore = defineStore("talent", () => {
  const api = useApi();
  const cycles = ref<ReviewCycle[]>([]);
  const courses = ref<TrainingCourse[]>([]);
  const openings = ref<JobOpening[]>([]);
  const loading = ref(false);

  const loadInto = async <T>(target: { value: T }, url: string) => {
    loading.value = true;
    try {
      target.value = (await api.get<T>(url)).data;
    } finally {
      loading.value = false;
    }
  };

  // ── تقييم الأداء ──
  const fetchCycles = () => loadInto(cycles, "/talent/review-cycles");
  const createCycle = async (payload: CycleInput) =>
    (await api.post<ReviewCycle>("/talent/review-cycles", payload)).data;
  const updateCycle = async (id: string, payload: Partial<CycleInput>) =>
    (await api.patch<ReviewCycle>(`/talent/review-cycles/${id}`, payload)).data;
  const removeCycle = async (id: string) => {
    await api.del(`/talent/review-cycles/${id}`);
  };
  const openCycle = async (
    id: string,
    payload: { employeeIds?: string[]; departmentId?: string } = {},
  ) => (await api.post<ReviewCycle>(`/talent/review-cycles/${id}/open`, payload)).data;
  const closeCycle = async (id: string) =>
    (await api.post<ReviewCycle>(`/talent/review-cycles/${id}/close`, {})).data;

  const reviews = async (filters: { cycleId?: string; status?: ReviewStatus | "" }) => {
    const params = new URLSearchParams();
    if (filters.cycleId) params.set("cycleId", filters.cycleId);
    if (filters.status) params.set("status", filters.status);
    const text = params.toString();
    return (
      await api.get<PerformanceReview[]>(`/talent/reviews${text ? `?${text}` : ""}`)
    ).data;
  };
  const review = async (id: string) =>
    (await api.get<PerformanceReview>(`/talent/reviews/${id}`)).data;
  const saveReview = async (id: string, payload: SaveReviewPayload) =>
    (await api.patch<PerformanceReview>(`/talent/reviews/${id}`, payload)).data;
  const submitReview = async (id: string, payload: SaveReviewPayload) =>
    (await api.post<PerformanceReview>(`/talent/reviews/${id}/submit`, payload)).data;
  /** تقييمات فريقي (أنا المدير المباشر) */
  const teamReviews = async () =>
    (await api.get<PerformanceReview[]>("/talent/reviews/team")).data;
  /** تقييماتي المسلَّمة */
  const myReviews = async () =>
    (await api.get<PerformanceReview[]>("/talent/reviews/me")).data;
  const acknowledgeReview = async (id: string, comment: string | null) =>
    (
      await api.post<PerformanceReview>(`/talent/reviews/me/${id}/acknowledge`, {
        comment,
      })
    ).data;

  // ── التدريب ──
  const fetchCourses = () => loadInto(courses, "/talent/courses");
  const createCourse = async (payload: CourseInput) =>
    (await api.post<TrainingCourse>("/talent/courses", payload)).data;
  const updateCourse = async (id: string, payload: Partial<CourseInput>) =>
    (await api.patch<TrainingCourse>(`/talent/courses/${id}`, payload)).data;
  const enrollments = async (courseId: string) =>
    (await api.get<TrainingEnrollment[]>(`/talent/courses/${courseId}/enrollments`)).data;
  const enroll = async (courseId: string, employeeIds: string[]) =>
    (
      await api.post<TrainingEnrollment[]>(`/talent/courses/${courseId}/enroll`, {
        employeeIds,
      })
    ).data;
  const completeCourse = async (id: string) =>
    (await api.post<TrainingCourse>(`/talent/courses/${id}/complete`, {})).data;
  const cancelCourse = async (id: string, reason: CourseCancelReason) =>
    (await api.post<TrainingCourse>(`/talent/courses/${id}/cancel`, { reason })).data;
  const recordEnrollment = async (id: string, payload: EnrollmentResultPayload) =>
    (await api.patch<TrainingEnrollment>(`/talent/enrollments/${id}`, payload)).data;
  const unenroll = async (id: string) => {
    await api.del(`/talent/enrollments/${id}`);
  };
  /** دوراتي */
  const myTraining = async () =>
    (await api.get<TrainingEnrollment[]>("/talent/training/me")).data;

  // ── التوظيف ──
  const fetchOpenings = () => loadInto(openings, "/talent/openings");
  const createOpening = async (payload: OpeningInput) =>
    (await api.post<JobOpening>("/talent/openings", payload)).data;
  const updateOpening = async (id: string, payload: Partial<OpeningInput>) =>
    (await api.patch<JobOpening>(`/talent/openings/${id}`, payload)).data;
  const setOpeningStatus = async (
    id: string,
    status: OpeningStatus,
    closeReason?: OpeningCloseReason,
  ) =>
    (
      await api.post<JobOpening>(`/talent/openings/${id}/status`, {
        status,
        ...(status === "closed" && { closeReason }),
      })
    ).data;
  const candidates = async (openingId: string) =>
    (await api.get<JobCandidate[]>(`/talent/openings/${openingId}/candidates`)).data;
  const addCandidate = async (openingId: string, payload: CandidateInput) =>
    (await api.post<JobCandidate>(`/talent/openings/${openingId}/candidates`, payload))
      .data;
  const updateCandidate = async (id: string, payload: Partial<CandidateInput>) =>
    (await api.patch<JobCandidate>(`/talent/candidates/${id}`, payload)).data;
  const moveCandidate = async (id: string, payload: MoveCandidatePayload) =>
    (await api.post<JobCandidate>(`/talent/candidates/${id}/stage`, payload)).data;

  return {
    cycles,
    courses,
    openings,
    loading,
    fetchCycles,
    createCycle,
    updateCycle,
    removeCycle,
    openCycle,
    closeCycle,
    reviews,
    review,
    saveReview,
    submitReview,
    teamReviews,
    myReviews,
    acknowledgeReview,
    fetchCourses,
    createCourse,
    updateCourse,
    enrollments,
    enroll,
    completeCourse,
    cancelCourse,
    recordEnrollment,
    unenroll,
    myTraining,
    fetchOpenings,
    createOpening,
    updateOpening,
    setOpeningStatus,
    candidates,
    addCandidate,
    updateCandidate,
    moveCandidate,
  };
});

<!--
  تعديل بيانات الموظف: نافذة واحدة من القائمة ومن ملفه. مسح حقل يمسحه فعلاً
  (null للسيرفر)، والإغلاق بتعديلات لم تُحفظ يسأل أولاً.
-->
<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="open" class="modal-overlay" @click.self="requestClose">
        <div class="modal modal-lg" role="dialog" aria-label="تعديل بيانات الموظف">
          <div class="modal__header">
            <h3>تعديل بيانات {{ employee?.fullName }}</h3>
            <button
              class="btn btn--icon btn--ghost"
              aria-label="إغلاق"
              @click="requestClose"
            >
              <X :size="20" />
            </button>
          </div>
          <form @submit.prevent="handleUpdate" class="modal-form">
          <section class="edit-group">
            <h4>البيانات الشخصية</h4>
            <div class="grid-2">
              <div class="form-group">
                <label>الاسم الكامل *</label
                ><input
                  v-model="editForm.fullName"
                  type="text"
                  class="form-input"
                  required
                />
              </div>
              <div class="form-group">
                <label>الجنسية *</label>
                <select
                  v-model="editForm.nationalityType"
                  class="form-select"
                  required
                >
                  <option
                    v-for="o in nationalityOptions"
                    :key="o.value"
                    :value="o.value"
                  >
                    {{ o.label }}
                  </option>
                </select>
              </div>
              <div
                v-if="editForm.nationalityType === 'non_saudi'"
                class="form-group"
              >
                <label
                  >تاريخ انتهاء {{ residencyLabel
                  }}{{ residencyRequired ? " *" : "" }}</label
                ><StbDateInput
                  v-model="editForm.iqamaExpiryDate"
                  type="date"
                  class="form-input"
                  :required="residencyRequired"
                />
              </div>
              <div class="form-group">
                <label>{{ nationalIdLabel }}</label
                ><input
                  v-model="editForm.nationalId"
                  type="text"
                  class="form-input"
                  :placeholder="nationalIdLabel"
                  maxlength="20"
                  @input="
                    editForm.nationalId = editForm.nationalId.replace(
                      /[^0-9]/g,
                      '',
                    )
                  "
                />
              </div>
              <!-- لملف حماية الأجور الإماراتي (SIF) -->
              <div
                v-if="auth.country === 'AE' || editForm.laborPersonId"
                class="form-group"
              >
                <label>الرقم الشخصي في الوزارة</label
                ><input
                  v-model="editForm.laborPersonId"
                  type="text"
                  class="form-input"
                  dir="ltr"
                  inputmode="numeric"
                  maxlength="14"
                  placeholder="14 رقماً"
                  @input="
                    editForm.laborPersonId = editForm.laborPersonId.replace(
                      /[^0-9]/g,
                      '',
                    )
                  "
                />
              </div>
              <div class="form-group">
                <label>رقم الهاتف</label
                ><StbPhoneInput v-model="editForm.phone" />
              </div>
            </div>
          </section>
          <section class="edit-group">
            <h4>الوظيفة</h4>
            <div class="grid-2">
              <div class="form-group">
                <label>المسمى الوظيفي</label
                ><input
                  v-model="editForm.jobTitle"
                  type="text"
                  class="form-input"
                />
              </div>
              <div class="form-group">
                <label>القسم</label>
                <select v-model="editForm.departmentId" class="form-select">
                  <option value="">بلا قسم</option>
                  <option
                    v-for="dept in departmentsStore.departments"
                    :key="dept.id"
                    :value="dept.id"
                  >
                    {{ dept.name }}
                  </option>
                </select>
              </div>
              <div class="form-group">
                <label>المدير المباشر</label>
                <EmployeePicker
                  v-model="editForm.managerId"
                  :exclude-id="employee?.id"
                  allow-empty
                  empty-label="بلا مدير مباشر"
                />
              </div>
              <div v-if="branchesStore.hasMany" class="form-group">
                <label>الفرع</label>
                <select v-model="editForm.branchId" class="form-select">
                  <option
                    v-for="branch in editBranchChoices"
                    :key="branch.id"
                    :value="branch.id"
                  >
                    {{ branch.name }}
                  </option>
                </select>
              </div>
              <div class="form-group">
                <label>الحالة الوظيفية</label>
                <select v-model="editForm.status" class="form-select">
                  <option value="active">نشط</option>
                  <option value="inactive">غير نشط</option>
                  <!-- الإنهاء إجراء من ملف الموظف (آخر يوم وسبب)؛ هنا يُعاد للعمل فقط -->
                  <option
                    v-if="editingStatus === 'terminated'"
                    value="terminated"
                  >
                    منتهي الخدمة
                  </option>
                </select>
                <small
                  v-if="editingStatus !== 'terminated'"
                  class="form-hint"
                >
                  لإنهاء الخدمة: من ملف الموظف ← «إنهاء الخدمة»
                </small>
              </div>
              <div class="form-group">
                <label>يقدّم طلبات بعد (يوم من التحاقه)</label>
                <StbNumberInput
                  v-model="editForm.requestEligibilityDays"
                  min="0"
                  max="365"
                  class="form-input"
                  placeholder="المدة العامة"
                />
              </div>
            </div>
          </section>
          <section class="edit-group">
            <h4>البصمة والحساب</h4>
            <div class="grid-2">
              <div class="form-group">
                <label>رقم البصمة على الجهاز</label>
                <input
                  v-model="editForm.attendancePin"
                  type="text"
                  class="form-input"
                  dir="ltr"
                  maxlength="20"
                  :placeholder="employee?.employeeCode"
                />
                <small class="form-hint">
                  فارغ = الجهاز يعرفه بكوده. اكتب رقمه إن سُجّل على الجهاز
                  برقم آخر — وتُنسب له بصماته السابقة بهذا الرقم.
                </small>
              </div>
              <div v-if="hasFeature('mobile_attendance')" class="form-group">
                <label>البصمة من الجوال</label>
                <label class="checkbox-label">
                  <input
                    v-model="editForm.mobilePunchEnabled"
                    type="checkbox"
                  />
                  <span>يبصم من تطبيق الجوال داخل نطاق فرعه</span>
                </label>
                <small
                  v-if="deviceName"
                  class="form-hint"
                >
                  مربوط بجوال: {{ deviceName }}
                  <button
                    v-can="'manage_attendance_settings'"
                    type="button"
                    class="btn btn--ghost btn--sm"
                    :disabled="unbinding"
                    @click="unbindDevice"
                  >
                    فك الربط
                  </button>
                </small>
              </div>
              <div
                v-if="can(P.USER_VIEW)"
                class="form-group full-width linked-user-section"
              >
                <label><LinkIcon :size="14" /> ربط بحساب مستخدم موجود</label>
                <div class="linked-user-controls">
                  <select
                    v-model="editForm.userId"
                    class="form-select"
                    :class="{ 'has-value': editForm.userId }"
                  >
                    <option value="">-- اختر مستخدماً للربط --</option>
                    <option
                      v-for="u in availableUsers"
                      :key="u.id"
                      :value="u.id"
                    >
                      {{ u.username }} ({{ u.email }})
                    </option>
                  </select>
                  <button
                    v-if="editForm.userId"
                    type="button"
                    class="btn btn--danger btn--sm unlink-btn"
                    @click="editForm.userId = ''"
                    title="إلغاء الربط"
                  >
                    <Unlink :size="14" />
                  </button>
                </div>
                <small class="form-hint"
                  >يظهر هنا فقط المستخدمون الذين لا يرتبطون بموظف آخر
                  حالياً.</small
                >
              </div>
            </div>
          </section>
          <section class="edit-group">
            <h4>المستندات والمؤهلات</h4>
            <div class="grid-2">
              <div class="form-group">
                <StbUploader
                  v-model="editForm.photo"
                  endpoint="/files/employee"
                  field-name="files"
                  accept="image/jpeg,image/png,image/webp"
                  :max-size="5 * 1024 * 1024"
                  label="صورة الموظف"
                  show-preview
                  idle-title="صورة بطاقته"
                  hint="JPG / PNG / WebP"
                  @error="toast.error"
                />
              </div>
              <div class="form-group">
                <label>صورة/ملف الهوية</label
                ><StbUploader
                  v-model="editForm.nationalIdCard"
                  endpoint="/files/employee"
                  field-name="files"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  :max-size="5 * 1024 * 1024"
                  idle-title="ارفع صورة الهوية أو ملف PDF"
                  hint="JPG / PNG / PDF — بحد أقصى 5 MB"
                  @error="toast.error"
                />
              </div>
              <div class="form-group full-width">
                    <div class="add-edu-header">
                      <button
                        type="button"
                        class="btn btn--sm btn--outline btn--dashed"
                        @click="addEducationRow"
                      >
                        <Plus :size="14" /> إضافة مؤهل جديد
                      </button>
                    </div>
                    <div
                      v-for="(edu, index) in editForm.educations"
                      :key="index"
                      class="education-item-card"
                    >
                      <div class="edu-item-header">
                        <span class="edu-index">#{{ index + 1 }}</span
                        ><button
                          type="button"
                          class="btn btn--icon btn--danger btn--sm"
                          @click="removeEducationRow(index)"
                          title="حذف"
                        >
                          <Trash2 :size="16" />
                        </button>
                      </div>
                      <div class="edu-item-fields">
                        <div class="form-group">
                          <label class="form-label">نوع الشهادة</label
                          ><input
                            v-model="edu.degree"
                            type="text"
                            class="form-input"
                            placeholder="مثال: بكالوريوس هندسة"
                          />
                        </div>
                        <div class="form-group">
                          <label class="form-label">رقم الشهادة</label
                          ><input
                            v-model="edu.certificateNumber"
                            type="text"
                            class="form-input"
                            placeholder="رقم الوثيقة"
                          />
                        </div>
                        <div class="form-group">
                          <label class="form-label"
                            >جهة الإصدار / المصدر</label
                          ><input
                            v-model="edu.issuingAuthority"
                            type="text"
                            class="form-input"
                            placeholder="مثال: جامعة الملك سعود"
                          />
                        </div>
                        <div class="form-group">
                          <label class="form-label"
                            >تاريخ الانتهاء (اختياري)</label
                          ><StbDateInput
                            v-model="edu.expiryDate"
                            type="date"
                            class="form-input"
                          />
                        </div>
                        <div class="form-group form-group--full">
                          <label class="form-label">مرفق الشهادة</label>
                          <div class="uploader-with-viewer">
                            <StbUploader
                              v-model="edu.attachment"
                              endpoint="/files/employee"
                              field-name="files"
                              accept=".pdf,.doc,.docx,image/*"
                              :max-size="5 * 1024 * 1024"
                              idle-title="ارفع صورة أو ملف PDF"
                              hint="PDF / Images — بحد أقصى 5 MB"
                              @error="toast.error"
                            />
                            <button
                              v-if="edu.attachment"
                              type="button"
                              class="btn btn--outline btn--sm view-file-btn"
                              @click="
                                openFileViewer(
                                  edu.attachment,
                                  `مرفق: ${edu.degree || 'شهادة'}`,
                                )
                              "
                            >
                              <Eye :size="14" /> عرض المرفق
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                    <div
                      v-if="editForm.educations.length === 0"
                      class="empty-mini"
                    >
                      <span
                        >لا توجد مؤهلات مضافة. اضغط "إضافة مؤهل جديد"
                        للبدء.</span
                      >
                    </div>
              </div>
            </div>
          </section>
          <div class="modal__footer">
            <button
              type="button"
              class="btn btn--ghost"
              @click="requestClose"
            >
              إلغاء
            </button>
            <button
              type="submit"
              class="btn btn--primary"
              :disabled="updating"
            >
              <span v-if="updating" class="spinner" /><span v-else
                >حفظ التغييرات</span
              >
            </button>
          </div>
        </form>
        </div>
      </div>
    </Transition>
  </Teleport>

  <FileViewerModal
    v-model="showFileViewer"
    :title="viewerTitle"
    :files="viewerFiles"
  />
  <ConfirmDialog
    v-model="confirmingClose"
    title="إغلاق بلا حفظ؟"
    message="عندك تعديلات لم تُحفظ، والإغلاق يلغيها."
    confirm-text="إغلاق بلا حفظ"
    @confirm="close"
  />
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import { Eye, Link as LinkIcon, Plus, Trash2, Unlink, X } from "lucide-vue-next";
import { useAuthStore } from "@/stores/auth";
import { useBranchesStore } from "@/stores/branches";
import { useDepartmentsStore } from "@/stores/departments";
import { useEmployeesStore } from "@/stores/employees";
import { useUsersStore } from "@/stores/users";
import { useAccess } from "@/composables/useAccess";
import { useToast } from "@/composables/useToast";
import ConfirmDialog from "@/components/global/ConfirmDialog.vue";
import FileViewerModal from "@/components/global/FileViewerModal.vue";
import EmployeePicker from "@/components/hr/EmployeePicker.vue";
import type {
  Education,
  Employee,
  FileRef,
  UpdateEmployeePayload,
  User,
} from "@/types";

const open = defineModel<boolean>({ required: true });
const props = defineProps<{ employee: Employee | null }>();
const emit = defineEmits<{ saved: [employee: Employee] }>();

const store = useEmployeesStore();
const usersStore = useUsersStore();
const departmentsStore = useDepartmentsStore();
const branchesStore = useBranchesStore();
const auth = useAuthStore();
const toast = useToast();
const { can, hasFeature, P } = useAccess();
const {
  nationalityOptions,
  nationalIdLabel,
  residencyLabel,
  residencyRequired,
} = useLabor();

const updating = ref(false);
/** الجوال المربوط بالبصمة (يُفك من هنا) */
const deviceName = ref<string | null>(null);

interface EditFormType {
  fullName: string;
  nationalityType: "saudi" | "non_saudi" | "outside_sponsorship";
  iqamaExpiryDate: string;
  nationalId: string;
  nationalIdCard: FileRef | null;
  laborPersonId: string;
  phone: string;
  jobTitle: string;
  departmentId: string;
  branchId: string;
  attendancePin: string;
  mobilePunchEnabled: boolean;
  status: "active" | "inactive" | "terminated";
  userId: string;
  educations: Education[];
  managerId: string;
  photo: FileRef | null;
  requestEligibilityDays: number | "";
}
const editForm = reactive<EditFormType>({
  fullName: "",
  nationalityType: "saudi",
  iqamaExpiryDate: "",
  nationalId: "",
  nationalIdCard: null,
  laborPersonId: "",
  phone: "",
  jobTitle: "",
  departmentId: "",
  branchId: "",
  attendancePin: "",
  mobilePunchEnabled: false,
  status: "active",
  userId: "",
  educations: [],
  managerId: "",
  photo: null,
  requestEligibilityDays: "",
});

/** الفروع النشطة، مع فرع الموظف الحالي حتى لو أُوقف */
const editBranchChoices = computed(() =>
  branchesStore.options.filter((b) => b.isActive || b.id === editForm.branchId),
);

/** من لا يرتبط بموظف آخر: من كل الموظفين لا من المعروض في القائمة */
const availableUsers = computed(() => {
  const taken = new Set(
    store.employees
      .filter((e) => e.id !== props.employee?.id)
      .map((e) => e.user?.id),
  );
  return usersStore.users.filter((u: User) => !taken.has(u.id));
});

const addEducationRow = () =>
  editForm.educations.push({
    degree: "",
    certificateNumber: "",
    issuingAuthority: "",
    expiryDate: "",
    attachment: null,
  });
const removeEducationRow = (index: number) =>
  editForm.educations.splice(index, 1);

// حالته المحفوظة: «منتهي الخدمة» يظهر في القائمة لمن انتهت خدمته فقط
const editingStatus = computed(() => props.employee?.status ?? null);

// ─── الفتح والإغلاق ───
let initial = "";
const confirmingClose = ref(false);
const close = () => {
  confirmingClose.value = false;
  open.value = false;
};
const requestClose = () => {
  if (updating.value) return;
  if (JSON.stringify(editForm) === initial) close();
  else confirmingClose.value = true;
};

const fill = (emp: Employee) => {
  Object.assign(editForm, {
    fullName: emp.fullName,
    nationalityType: emp.nationalityType,
    iqamaExpiryDate: emp.iqamaExpiryDate
      ? emp.iqamaExpiryDate.slice(0, 10)
      : "",
    nationalId: emp.nationalId ?? "",
    nationalIdCard: emp.nationalIdCard ?? null,
    laborPersonId: emp.laborPersonId ?? "",
    phone: emp.phone ?? "",
    jobTitle: emp.jobTitle ?? "",
    departmentId: emp.department?.id ?? "",
    branchId: emp.branchId ?? "",
    attendancePin: emp.attendancePin ?? "",
    mobilePunchEnabled: emp.mobilePunchEnabled ?? false,
    status: emp.status,
    userId: emp.user?.id ?? "",
    managerId: emp.managerId ?? "",
    photo: emp.photo ?? null,
    requestEligibilityDays: emp.requestEligibilityDays ?? "",
    educations: emp.educations
      ? JSON.parse(JSON.stringify(emp.educations))
      : [],
  });
  deviceName.value = emp.mobileDeviceName ?? null;
  initial = JSON.stringify(editForm);
};

watch(open, (isOpen) => {
  if (!isOpen || !props.employee) return;
  fill(props.employee);
  // قوائم الاختيار: ما لم يُحمَّل بعد
  if (can(P.USER_VIEW)) {
    if (!store.employees.length) void store.fetchAll();
    if (!usersStore.users.length) void usersStore.fetchAll();
  }
  if (!departmentsStore.departments.length) void departmentsStore.fetchAll();
  void branchesStore.fetchOptions();
});

const handleUpdate = async () => {
  const employee = props.employee;
  if (!employee) return;
  updating.value = true;
  try {
    const payload: UpdateEmployeePayload = {
      fullName: editForm.fullName,
      nationalityType: editForm.nationalityType,
      // null = مسح القيمة (غياب الحقل = لا تغيير)
      iqamaExpiryDate:
        editForm.nationalityType === "non_saudi"
          ? editForm.iqamaExpiryDate || null
          : null,
      nationalId: editForm.nationalId || null,
      nationalIdCardFileId: editForm.nationalIdCard?.id ?? null,
      laborPersonId: editForm.laborPersonId.trim() || null,
      phone: editForm.phone || null,
      jobTitle: editForm.jobTitle.trim() || null,
      departmentId: editForm.departmentId || null,
      branchId: editForm.branchId || undefined,
      // null = يعود الجهاز يعرفه بكوده
      attendancePin: editForm.attendancePin.trim() || null,
      mobilePunchEnabled: editForm.mobilePunchEnabled,
      status: editForm.status,
      managerId: editForm.managerId || null,
      photoFileId: editForm.photo?.id ?? null,
      requestEligibilityDays:
        editForm.requestEligibilityDays === ""
          ? null
          : Number(editForm.requestEligibilityDays),
      educations: editForm.educations.map((edu) => ({
        ...(edu.id ? { id: edu.id } : {}),
        degree: edu.degree,
        certificateNumber: edu.certificateNumber || undefined,
        issuingAuthority: edu.issuingAuthority || undefined,
        expiryDate: edu.expiryDate || undefined,
        attachmentFileId: edu.attachment?.id ?? null,
      })),
    };
    // ربط الحساب يُرسل حين يتغير فقط: يمس صلاحيات الدخول
    if (editForm.userId !== (employee.user?.id ?? "")) {
      payload.userId = editForm.userId || null;
    }
    const saved = await store.update(employee.id, payload);
    toast.success("حُفظت بيانات الموظف");
    close();
    emit("saved", saved);
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر حفظ البيانات"));
  } finally {
    updating.value = false;
  }
};

const unbinding = ref(false);
/** تغيّر جوال الموظف: تُربط بصمته التالية بالجديد */
const unbindDevice = async () => {
  const employee = props.employee;
  if (!employee) return;
  unbinding.value = true;
  try {
    await store.unbindMobileDevice(employee.id);
    deviceName.value = null;
    toast.success("تم فك ربط الجوال");
  } catch (e) {
    toast.error(getErrorMessage(e, "تعذر فك ربط الجوال"));
  } finally {
    unbinding.value = false;
  }
};

const showFileViewer = ref(false);
const viewerFiles = ref<FileRef[]>([]);
const viewerTitle = ref("");
const openFileViewer = (file: FileRef, title: string) => {
  viewerFiles.value = [file];
  viewerTitle.value = title;
  showFileViewer.value = true;
};
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.edit-group {
  h4 {
    margin-bottom: $space-3;
    font-size: $font-size-sm;
    font-weight: 600;
    color: $stb-text-muted;
  }

  & + & {
    padding-top: $space-4;
    border-top: 1px solid $stb-border;
  }
}

.modal-lg {
  max-width: 680px;
}

.modal-form {
  display: flex;
  flex-direction: column;
  gap: $space-4;
}

.grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: $space-4;
  @include respond-to("md") {
    grid-template-columns: 1fr;
  }
}

.full-width {
  grid-column: span 2;
  @include respond-to("md") {
    grid-column: span 1;
  }
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: $space-1;
  label {
    font-size: $font-size-sm;
    font-weight: 600;
    color: $stb-text-secondary;
    @include flex(row, center, flex-start, $space-2);
    svg {
      flex-shrink: 0;
    }
  }
}

.modal__footer {
  @include flex(row, center, flex-end, $space-3);
  padding-top: $space-4;
  border-top: 1px solid $stb-border;
}

.linked-user-controls {
  display: flex;
  gap: $space-2;
  align-items: center;
  select {
    flex: 1;
  }
  .unlink-btn {
    flex-shrink: 0;
    height: 38px;
    padding: 0 $space-3;
  }
}

.form-hint {
  font-size: 11px;
  color: $stb-text-muted;
  margin-top: $space-1;
}

.add-edu-header {
  margin-bottom: $space-3;
  display: flex;
  justify-content: flex-end;
}

.education-item-card {
  background: $stb-surface-2;
  border: 1px solid $stb-border;
  border-radius: $radius-md;
  padding: $space-4;
  margin-bottom: $space-3;
  position: relative;
  .edu-item-header {
    @include flex(row, center, space-between);
    margin-bottom: $space-3;
    padding-bottom: $space-2;
    border-bottom: 1px solid $stb-border;
    .edu-index {
      font-size: $font-size-sm;
      font-weight: 600;
      color: $stb-accent;
    }
  }
  .edu-item-fields {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: $space-3;
    @include respond-to("md") {
      grid-template-columns: 1fr;
    }
  }
}

.empty-mini {
  text-align: center;
  padding: $space-4;
  color: $stb-text-muted;
  font-size: $font-size-sm;
  background: rgba($stb-surface-3, 0.5);
  border-radius: $radius-md;
  border: 1px dashed $stb-border;
}

.uploader-with-viewer {
  display: flex;
  flex-direction: column;
  gap: $space-2;
  .view-file-btn {
    align-self: flex-start;
    font-size: $font-size-xs;
  }
}
</style>

<!--
  ملف رواتب البنك من المسير: يختار الصيغة، فيرى من سيدخل الملف وإجمالي التحويل،
  وما ينقص المنشأة أو كل موظف، ومن يُصرف له خارجه. ناقص البيانات لا يدخل الملف
  إلا بتخطيه صراحة، والملفات الصادرة تبقى مسجلة تحت المسير.
-->
<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="open" class="modal-overlay" @click.self="open = false">
        <div class="modal modal-bank">
          <div class="modal__header">
            <h3><Landmark :size="20" class="modal-icon" /> ملف رواتب البنك</h3>
            <button class="btn btn--icon btn--ghost" aria-label="إغلاق" @click="open = false">
              <X :size="20" />
            </button>
          </div>

          <div class="form-group">
            <label>الصيغة</label>
            <select v-model="format" class="form-select">
              <option v-for="(label, key) in BANK_FILE_FORMAT_LABELS" :key="key" :value="key">
                {{ label }}
              </option>
            </select>
          </div>

          <div v-if="loading" class="empty-state"><div class="spinner" /></div>
          <template v-else-if="check">
            <div class="summary">
              <div>
                <span class="text-muted">في الملف</span>
                <strong>{{ check.count }} موظف</strong>
              </div>
              <div>
                <span class="text-muted">إجمالي التحويل</span>
                <strong>{{ formatCurrency(check.total) }}</strong>
              </div>
            </div>

            <div v-if="employerIssue" class="notice notice--danger">
              <AlertTriangle :size="16" />
              <div>
                <b>بيانات المنشأة ناقصة</b> — من
                <NuxtLink to="/dashboard/hr-settings">إعدادات الموارد البشرية</NuxtLink>:
                <ul>
                  <li v-for="m in employerIssue.missing" :key="m">{{ m }}</li>
                </ul>
              </div>
            </div>

            <div v-if="employeeIssues.length" class="block">
              <h4>تنقصهم بيانات البنك ({{ employeeIssues.length }})</h4>
              <ul class="rows">
                <li v-for="issue in employeeIssues" :key="issue.employeeId!">
                  <NuxtLink :to="`/dashboard/employees/${issue.employeeId}`">{{ issue.name }}</NuxtLink>
                  <span class="text-muted">{{ issue.missing.join("، ") }}</span>
                </li>
              </ul>
              <label class="checkbox-label">
                <input v-model="skipInvalid" type="checkbox" />
                أصدر الملف بدونهم (يُصرف لهم خارجه)
              </label>
            </div>

            <div v-if="check.excluded.length" class="block">
              <h4>خارج الملف ({{ check.excluded.length }})</h4>
              <ul class="rows">
                <li v-for="row in check.excluded" :key="row.employeeId">
                  <span>{{ row.name }}</span>
                  <span class="text-muted">{{ row.reason }}</span>
                </li>
              </ul>
            </div>

            <p v-if="format === 'sa_wps' || format === 'uae_sif'" class="hint">
              راجع أول ملف مع البنك أو وكيل حماية الأجور قبل اعتماده: بعض البنوك
              تطلب ترتيب أعمدة خاصاً بها.
            </p>
          </template>

          <div v-if="history.length" class="block">
            <h4>ملفات صدرت لهذا المسير</h4>
            <ul class="rows">
              <li v-for="file in history" :key="file.id">
                <span dir="ltr">{{ file.fileName }}</span>
                <span class="text-muted">
                  {{ file.employeeCount }} موظف · {{ formatCurrency(file.total) }} ·
                  {{ formatDateTime(file.createdAt) }}
                </span>
              </li>
            </ul>
          </div>

          <div class="modal__footer">
            <button class="btn btn--ghost" @click="open = false">إغلاق</button>
            <button class="btn btn--primary" :disabled="!canDownload || downloading" @click="download">
              <span v-if="downloading" class="spinner spinner--sm" />
              <template v-else><Download :size="16" /> إصدار الملف</template>
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { AlertTriangle, Download, Landmark, X } from "lucide-vue-next";
import {
  BANK_FILE_FORMAT_LABELS,
  usePayrollStore,
  type BankFileCheck,
  type BankFileFormat,
  type BankFileRecord,
} from "@/stores/payroll";
import { useAuthStore } from "@/stores/auth";
import { useToast } from "@/composables/useToast";

const props = defineProps<{ payrollId: string }>();
const open = defineModel<boolean>({ required: true });

const store = usePayrollStore();
const auth = useAuthStore();
const toast = useToast();
const format = ref<BankFileFormat>("csv");
const check = ref<BankFileCheck | null>(null);
const history = ref<BankFileRecord[]>([]);
const loading = ref(false);
const downloading = ref(false);
const skipInvalid = ref(false);

const employerIssue = computed(() =>
  check.value?.issues.find((issue) => issue.employeeId === null),
);
const employeeIssues = computed(
  () => check.value?.issues.filter((issue) => issue.employeeId !== null) ?? [],
);
const canDownload = computed(
  () =>
    !!check.value &&
    check.value.count > 0 &&
    !employerIssue.value &&
    (employeeIssues.value.length === 0 || skipInvalid.value),
);

/** صيغة دولة الشركة أولاً */
const defaultFormat = (): BankFileFormat => {
  const country = auth.country;
  if (country === "AE") return "uae_sif";
  if (country === "SA") return "sa_wps";
  return "csv";
};

const load = async () => {
  loading.value = true;
  skipInvalid.value = false;
  try {
    check.value = await store.checkBankFile(props.payrollId, format.value);
  } catch (e) {
    check.value = null;
    toast.error(getErrorMessage(e));
  } finally {
    loading.value = false;
  }
};

const loadHistory = async () => {
  try {
    history.value = await store.bankFiles(props.payrollId);
  } catch {
    history.value = [];
  }
};

watch(open, (isOpen) => {
  if (!isOpen) return;
  format.value = defaultFormat();
  load();
  loadHistory();
});
watch(format, () => {
  if (open.value) load();
});

const download = async () => {
  downloading.value = true;
  try {
    await store.downloadBankFile(props.payrollId, format.value, skipInvalid.value);
    toast.success("صدر ملف البنك");
    loadHistory();
  } catch (e) {
    toast.error(getErrorMessage(e));
  } finally {
    downloading.value = false;
  }
};
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.modal-bank {
  max-width: 620px;
  max-height: 92vh;
  overflow-y: auto;
  @include scrollbar;
  display: flex;
  flex-direction: column;
  gap: $space-4;
}
.modal-icon {
  color: $stb-accent;
  margin-left: $space-2;
}
.form-group {
  display: flex;
  flex-direction: column;
  gap: $space-1;
  label {
    font-size: $font-size-sm;
    font-weight: 600;
    color: $stb-text-secondary;
  }
}
.summary {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: $space-3;
  > div {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: $space-3;
    border-radius: $radius-md;
    background: rgba($stb-accent, 0.06);
  }
  span {
    font-size: $font-size-xs;
  }
}
.notice {
  @include flex(row, flex-start, flex-start, $space-2);
  padding: $space-3;
  border-radius: $radius-md;
  font-size: $font-size-sm;
  ul {
    margin: $space-1 0 0;
    padding-inline-start: $space-4;
  }
  &--danger {
    background: rgba($stb-danger, 0.08);
    color: $stb-danger;
  }
}
.block {
  display: flex;
  flex-direction: column;
  gap: $space-2;
  h4 {
    margin: 0;
    font-size: $font-size-sm;
    color: $stb-text-secondary;
  }
}
.rows {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: $space-1;
  max-height: 180px;
  overflow-y: auto;
  @include scrollbar;
  li {
    @include flex(row, center, space-between, $space-3);
    font-size: $font-size-sm;
    padding: $space-1 0;
    border-bottom: 1px solid $stb-border;
  }
}
.hint {
  margin: 0;
  font-size: $font-size-xs;
  color: $stb-text-muted;
}
</style>

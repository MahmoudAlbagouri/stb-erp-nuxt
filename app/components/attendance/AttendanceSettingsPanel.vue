<!-- components/attendance/AttendanceSettingsPanel.vue -->
<!-- سياسة الحضور للشركة: أيام الراحة، العطلات الرسمية، طريقة حساب اليوم
     (السماح، التقريب، الأزواج، الإضافي)، أثر الحضور في مسير الرواتب (البصمة
     الواحدة وشرائح التأخير)، رمضان، صورة بصمة الجوال، القفل، ونسخ البصمات. -->
<template>
  <div v-if="loading" class="empty-state">
    <div class="spinner spinner--lg" />
  </div>

  <div v-else-if="form" class="settings">
    <!-- أيام الراحة -->
    <section class="card section">
      <h3><CalendarOff :size="18" /> أيام الراحة الأسبوعية</h3>
      <p class="hint">
        لا يُحسب فيها غياب، والعمل فيها إضافي كله. لوردية معينة أيام راحة مختلفة
        (حراسة تعمل الجمعة مثلاً)؟ حددها من صفحة أوقات الدوام.
      </p>
      <div class="days">
        <label v-for="d in WEEKDAYS" :key="d.value" class="checkbox-label day">
          <input
            v-model="form.weeklyOffDays"
            type="checkbox"
            :value="d.value"
            :disabled="!canManage"
          />
          {{ d.label }}
        </label>
      </div>
    </section>

    <!-- العطلات الرسمية -->
    <section class="card section">
      <div class="section__head">
        <h3><PartyPopper :size="18" /> العطلات الرسمية</h3>
        <select v-model.number="holidayYear" class="form-select year">
          <option v-for="y in years" :key="y" :value="y">{{ y }}</option>
        </select>
      </div>
      <p class="hint">لا يُحسب فيها غياب على أحد، والعمل فيها إضافي كله.</p>

      <form v-if="canManage" class="holiday-form" @submit.prevent="addHoliday">
        <input
          v-model="holidayForm.name"
          class="form-input"
          required
          maxlength="100"
          placeholder="مثال: عيد الفطر"
        />
        <StbDateInput
          v-model="holidayForm.startDate"
          type="date"
          class="form-input"
          required
        />
        <StbDateInput
          v-model="holidayForm.endDate"
          type="date"
          class="form-input"
        />
        <button class="btn btn--primary" :disabled="addingHoliday">
          <span v-if="addingHoliday" class="spinner spinner--sm" />
          <Plus v-else :size="16" />
          إضافة
        </button>
      </form>
      <small v-if="canManage" class="hint">
        تاريخ النهاية لعطلة أكثر من يوم؛ اتركه فارغاً ليوم واحد.
      </small>

      <ul v-if="holidays.length" class="holidays">
        <li v-for="h in holidays" :key="h.id">
          <span class="holidays__name">{{ h.name }}</span>
          <span class="holidays__dates" dir="ltr">
            {{ h.startDate
            }}{{ h.endDate !== h.startDate ? ` → ${h.endDate}` : "" }}
          </span>
          <button
            v-if="canManage"
            class="btn btn--sm btn--ghost"
            aria-label="حذف"
            @click="removeHoliday(h)"
          >
            <Trash2 :size="14" />
          </button>
        </li>
      </ul>
      <p v-else class="hint">لا توجد عطلات مسجلة لهذه السنة.</p>
    </section>

    <!-- طريقة حساب اليوم -->
    <section class="card section">
      <h3><Calculator :size="18" /> طريقة حساب اليوم</h3>
      <p class="hint">
        تسري على كل التقارير والكشف والمسير، ومنها ما يُحسب للأيام الماضية عند
        إعداد مسير جديد.
      </p>
      <div class="grid-2">
        <div class="form-group">
          <label>بصمات اليوم</label>
          <select
            v-model="form.punchPairing"
            class="form-select"
            :disabled="!canManage"
          >
            <option v-for="(label, key) in PUNCH_PAIRING_LABELS" :key="key" :value="key">
              {{ label }}
            </option>
          </select>
        </div>
        <div class="form-group">
          <label>فترة السماح</label>
          <select
            v-model="form.graceMode"
            class="form-select"
            :disabled="!canManage"
          >
            <option v-for="(label, key) in GRACE_MODE_LABELS" :key="key" :value="key">
              {{ label }}
            </option>
          </select>
        </div>
        <div class="form-group">
          <label>تقريب التأخير</label>
          <select
            v-model.number="form.lateRounding"
            class="form-select"
            :disabled="!canManage"
          >
            <option v-for="b in ROUNDING_BLOCKS" :key="b" :value="b">
              {{ b ? `لأعلى ${b} دقائق` : "بلا تقريب" }}
            </option>
          </select>
        </div>
        <div class="form-group">
          <label>ما يُحسب إضافياً</label>
          <select
            v-model="form.overtimeCount"
            class="form-select"
            :disabled="!canManage"
          >
            <option v-for="(label, key) in OVERTIME_COUNT_LABELS" :key="key" :value="key">
              {{ label }}
            </option>
          </select>
        </div>
        <div class="form-group">
          <label>تقريب الإضافي</label>
          <select
            v-model.number="form.overtimeRounding"
            class="form-select"
            :disabled="!canManage"
          >
            <option v-for="b in ROUNDING_BLOCKS" :key="b" :value="b">
              {{ b ? `لأسفل ${b} دقائق` : "بلا تقريب" }}
            </option>
          </select>
        </div>
      </div>
      <small v-if="form.punchPairing === 'pairs'" class="hint">
        الخروج والعودة أثناء الدوام يُحسبان: الخروج خارج الاستراحة يُخصم كتأخير،
        وعدد بصمات فردي يجعل اليوم «بصمة واحدة».
      </small>
      <small v-if="form.overtimeCount === 'approved'" class="hint">
        لا إضافي إلا بطلب يعتمده المدير من «طلبات الحضور»، وفي حدود ما بقي فعلاً.
      </small>
    </section>

    <!-- المسير -->
    <section class="card section">
      <h3><Wallet :size="18" /> الحضور في مسير الرواتب</h3>
      <p class="hint">
        يُحسب عند إعداد المسير لموظفي الورديات فقط (من لا وردية له لا يُقاس
        بالبصمة). الإجازات المعتمدة والراحة والعطلات ليست غياباً.
      </p>
      <label class="checkbox-label">
        <input
          v-model="form.deductAbsence"
          type="checkbox"
          :disabled="!canManage"
        />
        خصم أيام الغياب (بأجر اليوم كما في إعدادات الموارد البشرية)
      </label>
      <label class="checkbox-label">
        <input
          v-model="form.deductLateness"
          type="checkbox"
          :disabled="!canManage"
        />
        خصم التأخير والانصراف المبكر بعد فترة السماح (بأجر الدقيقة)
      </label>
      <label class="checkbox-label">
        <input
          v-model="form.payOvertime"
          type="checkbox"
          :disabled="!canManage"
        />
        صرف أجر الساعات الإضافية
      </label>
      <template v-if="form.payOvertime">
        <div class="grid-2">
          <div class="form-group">
            <label>سعر الإضافي</label>
            <select
              v-model="form.overtimeMode"
              class="form-select"
              :disabled="!canManage"
            >
              <option value="law">
                بقانون {{ law?.countryName ?? "دولة الشركة" }}
              </option>
              <option value="custom">نسب تحددها الشركة</option>
            </select>
          </div>
          <div v-if="form.overtimeMode === 'custom'" class="form-group">
            <label>أجر الساعة من</label>
            <select
              v-model="form.overtimeBasis"
              class="form-select"
              :disabled="!canManage"
            >
              <option value="basic">الراتب الأساسي</option>
              <option value="total">إجمالي الراتب بالبدلات</option>
            </select>
          </div>
        </div>
        <p v-if="form.overtimeMode === 'law'" class="hint">
          {{
            law?.overtime?.law ??
            `أجر الساعة الإضافية ${law?.overtimePercent ?? 150}% من ساعة الأساسي`
          }}
        </p>
        <div v-else class="grid-2">
          <div class="form-group">
            <label>ساعة يوم العمل (% من أجر الساعة)</label>
            <StbNumberInput
              v-model.number="form.overtimeRatePercent"
              min="100"
              max="300"
              class="form-input"
              :disabled="!canManage"
            />
          </div>
          <div class="form-group">
            <label>ساعة الليل %</label>
            <StbNumberInput
              v-model="form.overtimeNightPercent"
              min="100"
              max="400"
              class="form-input"
              placeholder="كيوم العمل"
              :disabled="!canManage"
            />
          </div>
          <div class="form-group">
            <label>ساعة يوم الراحة %</label>
            <StbNumberInput
              v-model="form.overtimeRestDayPercent"
              min="100"
              max="400"
              class="form-input"
              placeholder="كيوم العمل"
              :disabled="!canManage"
            />
          </div>
          <div class="form-group">
            <label>ساعة العطلة الرسمية %</label>
            <StbNumberInput
              v-model="form.overtimeHolidayPercent"
              min="100"
              max="400"
              class="form-input"
              placeholder="كيوم العمل"
              :disabled="!canManage"
            />
          </div>
        </div>
        <div class="grid-2">
          <div class="form-group">
            <label>بداية الليل</label>
            <input
              v-model="form.nightFrom"
              type="time"
              class="form-input"
              :placeholder="law?.overtime?.nightFrom"
              :disabled="!canManage"
            />
          </div>
          <div class="form-group">
            <label>نهاية الليل</label>
            <input
              v-model="form.nightTo"
              type="time"
              class="form-input"
              :placeholder="law?.overtime?.nightTo"
              :disabled="!canManage"
            />
          </div>
        </div>
        <small class="hint">
          {{
            law?.overtime?.nightFrom
              ? `فارغان = نافذة القانون من ${law.overtime.nightFrom} إلى ${law.overtime.nightTo}. عدّلهما إن اختلف الغروب في مدينتك.`
              : "حدد نافذة الليل إن كان لساعاته سعر مختلف، أو اتركهما."
          }}
        </small>
      </template>
      <div v-if="form.deductAbsence" class="form-group">
        <label>يوم البصمة الواحدة</label>
        <select
          v-model="form.incompletePolicy"
          class="form-select narrow"
          :disabled="!canManage"
        >
          <option v-for="(label, key) in INCOMPLETE_POLICY_LABELS" :key="key" :value="key">
            {{ label }}
          </option>
        </select>
      </div>
      <div v-if="form.deductLateness" class="form-group">
        <div class="row-head">
          <label>شرائح التأخير</label>
          <button
            v-if="canManage && (form.lateTiers?.length ?? 0) < 6"
            type="button"
            class="btn btn--sm btn--ghost"
            @click="addTier"
          >
            <Plus :size="14" /> شريحة
          </button>
        </div>
        <div v-for="(tier, i) in form.lateTiers ?? []" :key="i" class="tier-row">
          <span>من تأخر</span>
          <StbNumberInput
            v-model.number="tier.minutes"
            min="1"
            max="600"
            class="form-input"
            :disabled="!canManage"
          />
          <span>دقيقة فأكثر يُخصم</span>
          <select
            v-model.number="tier.dayFraction"
            class="form-select"
            :disabled="!canManage"
          >
            <option v-for="f in DAY_FRACTIONS" :key="f.value" :value="f.value">
              {{ f.label }}
            </option>
          </select>
          <button
            v-if="canManage"
            type="button"
            class="btn btn--icon btn--ghost"
            aria-label="حذف"
            @click="form.lateTiers!.splice(i, 1)"
          >
            <Trash2 :size="14" />
          </button>
        </div>
        <small class="hint">
          {{
            form.lateTiers?.length
              ? "تأخير اليوم يُخصم بأعلى شريحة بلغها، وما تحت أول شريحة لا يُخصم. الانصراف المبكر والخروج يبقيان بالدقيقة."
              : "بلا شرائح: التأخير يُخصم بالدقيقة."
          }}
        </small>
      </div>
      <div class="grid-2">
        <div class="form-group">
          <label>أقل إضافي يُحتسب في اليوم (دقائق)</label>
          <StbNumberInput
            v-model.number="form.overtimeMinMinutes"
            min="0"
            max="240"
            class="form-input"
            :disabled="!canManage"
          />
        </div>
      </div>
      <div v-if="form.deductAbsence" class="info-note info-note--warn">
        <AlertTriangle :size="15" />
        <span>
          تأكد أن كل موظفي الورديات يبصمون فعلاً قبل تفعيل خصم الغياب: من لا تصل
          بصماته يُخصم الشهر كله. راجع مسودة المسير قبل صرفها.
        </span>
      </div>
    </section>

    <!-- رمضان والفترات الخاصة -->
    <section class="card section">
      <div class="section__head">
        <h3><Moon :size="18" /> رمضان</h3>
        <select v-model.number="periodYear" class="form-select year">
          <option v-for="y in years" :key="y" :value="y">{{ y }}</option>
        </select>
      </div>
      <p class="hint">
        في هذه الأيام تسري مواعيد رمضان المحددة في كل وردية (والوردية بلا موعد
        رمضان تبقى على موعدها).
      </p>
      <form v-if="canManage" class="holiday-form" @submit.prevent="addPeriod">
        <input
          v-model="periodForm.name"
          class="form-input"
          required
          maxlength="100"
          placeholder="مثال: رمضان 1448"
        />
        <StbDateInput
          v-model="periodForm.startDate"
          type="date"
          class="form-input"
          required
        />
        <StbDateInput
          v-model="periodForm.endDate"
          type="date"
          class="form-input"
          required
        />
        <button class="btn btn--primary" :disabled="addingPeriod">
          <span v-if="addingPeriod" class="spinner spinner--sm" />
          <Plus v-else :size="16" />
          إضافة
        </button>
      </form>
      <ul v-if="periods.length" class="holidays">
        <li v-for="p in periods" :key="p.id">
          <span class="holidays__name">{{ p.name }}</span>
          <span class="holidays__dates" dir="ltr">
            {{ String(p.startDate).slice(0, 10) }} →
            {{ String(p.endDate).slice(0, 10) }}
          </span>
          <button
            v-if="canManage"
            class="btn btn--sm btn--ghost"
            aria-label="حذف"
            @click="removePeriod(p)"
          >
            <Trash2 :size="14" />
          </button>
        </li>
      </ul>
      <p v-else class="hint">لا فترة رمضان مسجلة لهذه السنة.</p>
    </section>

    <!-- صورة بصمة الجوال -->
    <section v-feature="'mobile_attendance'" class="card section">
      <h3><Camera :size="18" /> صورة مع بصمة الجوال</h3>
      <select
        v-model="form.mobileSelfie"
        class="form-select narrow"
        :disabled="!canManage"
      >
        <option v-for="(label, key) in MOBILE_SELFIE_LABELS" :key="key" :value="key">
          {{ label }}
        </option>
      </select>
      <p class="hint">
        يلتقط التطبيق صورة الموظف لحظة البصمة وتظهر بجوارها في السجل. الصورة
        تُقبل مرة واحدة ولا تُعاد لبصمة أخرى.
      </p>
    </section>

    <!-- قفل الحضور -->
    <section v-if="lock" class="card section">
      <h3><Lock :size="18" /> قفل فترة الحضور</h3>
      <p class="hint">
        الفترة المقفلة لا تُضاف فيها بصمة يدوية ولا تُعدَّل ولا تُستورد، ولا
        تتغير عطلاتها. بصمات الأجهزة تُقبل دائماً. والشهر الذي صُرف مسيره مقفل
        لموظفيه تلقائياً.
      </p>
      <div class="lock-state">
        <span v-if="lock.lockedThrough">
          مقفل حتى <strong dir="ltr">{{ lock.lockedThrough }}</strong>
          <template v-if="lock.lockedByName">
            · أقفله {{ lock.lockedByName }}
          </template>
        </span>
        <span v-else class="text-muted">لا قفل يدوي</span>
      </div>
      <div v-if="lock.disbursedMonths.length" class="months">
        <span class="hint">صُرف مسيرها:</span>
        <span
          v-for="month in lock.disbursedMonths"
          :key="month"
          class="badge badge--terminated"
          dir="ltr"
          >{{ month }}</span
        >
      </div>
      <form v-if="canManage" class="lock-form" @submit.prevent="applyLock">
        <StbDateInput
          v-model="lockDay"
          type="date"
          class="form-input"
          :max="yesterday"
          required
        />
        <button class="btn btn--primary" :disabled="locking || !lockDay">
          <span v-if="locking" class="spinner spinner--sm" />
          <span v-else>قفل حتى هذا اليوم</span>
        </button>
        <button
          v-if="lock.lockedThrough"
          type="button"
          class="btn btn--ghost"
          :disabled="locking"
          @click="releaseLock"
        >
          رفع القفل
        </button>
      </form>
    </section>

    <!-- نسخ البصمات -->
    <section class="card section">
      <h3><Fingerprint :size="18" /> نسخ البصمات بين أجهزة ZKTeco</h3>
      <label class="checkbox-label">
        <input
          v-model="form.syncBiometrics"
          type="checkbox"
          :disabled="!canManage"
        />
        الموظف يسجّل بصمته على جهاز واحد، فتصل لباقي أجهزة الشركة
      </label>
      <p class="hint">
        يحفظ السيرفر قوالب البصمات (لا صورها) مشفّرة، لموظفين مربوطين فقط،
        ويرسلها للأجهزة الأخرى. إيقافه يحذف كل القوالب من السيرفر فوراً. بصمات
        بين موديلات مختلفة قد لا تتوافق — الجهاز يرفض ما لا يقبله دون ضرر.
      </p>
    </section>

    <div v-if="canManage" class="save-bar">
      <button
        class="btn btn--primary"
        :disabled="saving || !dirty"
        @click="save"
      >
        <span v-if="saving" class="spinner spinner--sm" />
        <span v-else>حفظ الإعدادات</span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from "vue";
import {
  AlertTriangle,
  Calculator,
  CalendarOff,
  Camera,
  Fingerprint,
  Lock,
  Moon,
  PartyPopper,
  Plus,
  Trash2,
  Wallet,
} from "lucide-vue-next";
import { useAttendanceStore } from "@/stores/attendance";
import { useToast } from "@/composables/useToast";
import type {
  AttendanceLock,
  AttendanceSettings,
  PublicHoliday,
  SpecialPeriod,
} from "@/types";

/** جزء اليوم المخصوم لشريحة تأخير */
const DAY_FRACTIONS = [
  { value: 0.25, label: "ربع يوم" },
  { value: 0.33, label: "ثلث يوم" },
  { value: 0.5, label: "نصف يوم" },
  { value: 0.75, label: "ثلاثة أرباع يوم" },
  { value: 1, label: "يوماً كاملاً" },
];

const emit = defineEmits<{ saved: [] }>();

const store = useAttendanceStore();
const toast = useToast();
const access = useAccess();
const canManage = computed(() => access.can(PERMS.ATTENDANCE_SETTINGS_MANAGE));

const loading = ref(true);
const saving = ref(false);
const saved = ref<AttendanceSettings | null>(null);
const form = ref<AttendanceSettings | null>(null);

const thisYear = Number(companyToday().slice(0, 4));
const years = [thisYear - 1, thisYear, thisYear + 1];
const holidayYear = ref(thisYear);
const holidays = ref<PublicHoliday[]>([]);
const addingHoliday = ref(false);
const holidayForm = reactive({ name: "", startDate: "", endDate: "" });

// قانون دولة الشركة: نسب الإضافي ونافذة الليل الافتراضية
const { law } = useLabor();

// ─── قفل الحضور ───
const lock = ref<AttendanceLock | null>(null);
const lockDay = ref("");
const locking = ref(false);
const yesterday = computed(() => {
  const today = new Date(`${companyToday()}T00:00:00Z`);
  today.setUTCDate(today.getUTCDate() - 1);
  return today.toISOString().slice(0, 10);
});
const loadLock = async () => {
  try {
    lock.value = await store.fetchLock();
  } catch {
    lock.value = null;
  }
};
const applyLock = async () => {
  locking.value = true;
  try {
    lock.value = await store.setLock(lockDay.value);
    toast.success("أُقفل الحضور");
  } catch (e) {
    toast.error(getErrorMessage(e));
  } finally {
    locking.value = false;
  }
};
const releaseLock = async () => {
  if (!confirm("رفع القفل يتيح التعديل اليدوي في الفترة كلها. متابعة؟")) return;
  locking.value = true;
  try {
    lock.value = await store.setLock(null);
    toast.success("رُفع القفل");
  } catch (e) {
    toast.error(getErrorMessage(e));
  } finally {
    locking.value = false;
  }
};

// ─── شرائح التأخير ───
const addTier = () => {
  if (!form.value) return;
  const tiers = form.value.lateTiers ?? [];
  const last = tiers[tiers.length - 1];
  tiers.push({
    minutes: last ? last.minutes + 30 : 30,
    dayFraction: last ? Math.min(1, last.dayFraction + 0.25) : 0.25,
  });
  form.value.lateTiers = tiers;
};

// ─── رمضان ───
const periodYear = ref(thisYear);
const periods = ref<SpecialPeriod[]>([]);
const addingPeriod = ref(false);
const periodForm = reactive({ name: "", startDate: "", endDate: "" });
const loadPeriods = async () => {
  try {
    periods.value = await store.fetchSpecialPeriods(periodYear.value);
  } catch {
    periods.value = [];
  }
};
const addPeriod = async () => {
  addingPeriod.value = true;
  try {
    await store.createSpecialPeriod({
      name: periodForm.name.trim(),
      startDate: periodForm.startDate,
      endDate: periodForm.endDate,
    });
    periodYear.value = Number(periodForm.startDate.slice(0, 4));
    Object.assign(periodForm, { name: "", startDate: "", endDate: "" });
    await loadPeriods();
    toast.success("أُضيفت فترة رمضان");
  } catch (e) {
    toast.error(getErrorMessage(e));
  } finally {
    addingPeriod.value = false;
  }
};
const removePeriod = async (period: SpecialPeriod) => {
  if (!confirm(`حذف "${period.name}"؟`)) return;
  try {
    await store.deleteSpecialPeriod(period.id);
    await loadPeriods();
  } catch (e) {
    toast.error(getErrorMessage(e));
  }
};
watch(periodYear, loadPeriods);

const dirty = computed(
  () => JSON.stringify(form.value) !== JSON.stringify(saved.value),
);

const loadHolidays = async () => {
  try {
    holidays.value = await store.fetchHolidays(holidayYear.value);
  } catch (e) {
    toast.error(getErrorMessage(e));
  }
};

const save = async () => {
  if (!form.value || !saved.value) return;
  if (form.value.weeklyOffDays.length === 7) {
    toast.error("لا بد من يوم عمل واحد على الأقل في الأسبوع");
    return;
  }
  if (
    saved.value.syncBiometrics &&
    !form.value.syncBiometrics &&
    !confirm("إيقاف النسخ يحذف كل قوالب البصمات المحفوظة على السيرفر. متابعة؟")
  ) {
    return;
  }
  saving.value = true;
  try {
    const { tenantId: _ignored, ...payload } =
      form.value as AttendanceSettings & {
        tenantId?: string;
      };
    // الحقل الفارغ = يتبع يوم العمل أو نافذة القانون
    const orNull = <T,>(value: T | "" | null | undefined) =>
      value === "" || value === undefined ? null : value;
    const percent = (value: number | string | null) =>
      orNull(value) === null ? null : Number(value);
    const updated = await store.updateSettings({
      ...payload,
      overtimeNightPercent: percent(payload.overtimeNightPercent),
      overtimeRestDayPercent: percent(payload.overtimeRestDayPercent),
      overtimeHolidayPercent: percent(payload.overtimeHolidayPercent),
      nightFrom: orNull(payload.nightFrom),
      nightTo: orNull(payload.nightTo),
      lateTiers: payload.lateTiers?.length
        ? payload.lateTiers.map((t) => ({
            minutes: Number(t.minutes),
            dayFraction: Number(t.dayFraction),
          }))
        : null,
    });
    saved.value = structuredClone(updated);
    form.value = structuredClone(updated);
    toast.success("تم حفظ إعدادات الحضور");
    emit("saved");
  } catch (e) {
    toast.error(getErrorMessage(e));
  } finally {
    saving.value = false;
  }
};

const addHoliday = async () => {
  addingHoliday.value = true;
  try {
    await store.createHoliday({
      name: holidayForm.name.trim(),
      startDate: holidayForm.startDate,
      endDate: holidayForm.endDate || undefined,
    });
    holidayYear.value = Number(holidayForm.startDate.slice(0, 4));
    Object.assign(holidayForm, { name: "", startDate: "", endDate: "" });
    await loadHolidays();
    toast.success("تمت إضافة العطلة");
  } catch (e) {
    toast.error(getErrorMessage(e));
  } finally {
    addingHoliday.value = false;
  }
};

const removeHoliday = async (holiday: PublicHoliday) => {
  if (!confirm(`حذف عطلة "${holiday.name}"؟`)) return;
  try {
    await store.deleteHoliday(holiday.id);
    await loadHolidays();
  } catch (e) {
    toast.error(getErrorMessage(e));
  }
};

watch(holidayYear, loadHolidays);

onMounted(async () => {
  try {
    const settings = await store.fetchSettings();
    saved.value = structuredClone(settings);
    form.value = structuredClone(settings);
    await Promise.all([loadHolidays(), loadLock(), loadPeriods()]);
  } catch (e) {
    toast.error(getErrorMessage(e));
  } finally {
    loading.value = false;
  }
});
</script>

<style lang="scss" scoped>
@use "~/assets/scss/variables" as *;
@use "~/assets/scss/mixins" as *;

.settings {
  display: flex;
  flex-direction: column;
  gap: $space-4;
}
.section {
  padding: $space-4 $space-5;
  display: flex;
  flex-direction: column;
  gap: $space-3;

  h3 {
    @include flex(row, center, flex-start, $space-2);
    margin: 0;
    font-size: $font-size-base;
    svg {
      color: $stb-accent;
    }
  }
  &__head {
    @include flex(row, center, space-between, $space-3);
  }
}
.hint {
  margin: 0;
  font-size: $font-size-xs;
  color: $stb-text-muted;
}
.days {
  display: flex;
  flex-wrap: wrap;
  gap: $space-2;
}
.day {
  padding: $space-2 $space-3;
  border: 1px solid $stb-border;
  border-radius: $radius-md;
}
.year {
  width: auto;
}
.narrow {
  max-width: 320px;
}
.row-head {
  @include flex(row, center, space-between, $space-2);
}
.tier-row {
  display: grid;
  grid-template-columns: auto 90px auto 1fr auto;
  gap: $space-2;
  align-items: center;
  font-size: $font-size-sm;
  color: $stb-text-secondary;
  @include respond-to("sm") {
    grid-template-columns: 1fr 1fr;
  }
}
.holiday-form {
  display: grid;
  grid-template-columns: 2fr 1fr 1fr auto;
  gap: $space-2;
  @include respond-to("md") {
    grid-template-columns: 1fr;
  }
}
.holidays {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;

  li {
    @include flex(row, center, space-between, $space-3);
    padding: $space-2 0;
    border-bottom: 1px solid $stb-border;
    font-size: $font-size-sm;
  }
  &__name {
    flex: 1;
    font-weight: 600;
  }
  &__dates {
    color: $stb-text-secondary;
  }
}
.grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: $space-3;
  @include respond-to("sm") {
    grid-template-columns: 1fr;
  }
}
.form-group {
  display: flex;
  flex-direction: column;
  gap: $space-1;
  label {
    font-size: $font-size-xs;
    font-weight: 600;
    color: $stb-text-secondary;
  }
}
.info-note {
  @include flex(row, flex-start, flex-start, $space-2);
  padding: $space-3 $space-4;
  border-radius: $radius-md;
  font-size: $font-size-sm;
  color: $stb-text-secondary;
  svg {
    flex-shrink: 0;
    margin-top: 1px;
  }
  &--warn {
    background: rgba($stb-warning, 0.08);
    border: 1px solid rgba($stb-warning, 0.3);
    svg {
      color: $stb-warning;
    }
  }
}
.save-bar {
  @include flex(row, center, flex-end);
}
.lock-state {
  font-size: $font-size-sm;
}
.months {
  display: flex;
  flex-wrap: wrap;
  gap: $space-2;
  align-items: center;
}
.lock-form {
  display: flex;
  flex-wrap: wrap;
  gap: $space-2;
  .form-input {
    width: auto;
  }
}
</style>

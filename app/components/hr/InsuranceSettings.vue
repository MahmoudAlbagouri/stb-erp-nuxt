<!--
  تأمينات الشركة بقانون دولتها: فروعها ونسبها هذا الشهر وما سيتغير قريباً، أو نسب
  مخصصة تحل محلها. الدولة تُختار عند إنشاء الحساب، ومنها كل ما هنا.
-->
<template>
  <section class="card ins">
    <header class="ins__head">
      <div>
        <h2>{{ law.insurance?.name ?? "التأمينات الاجتماعية" }}</h2>
        <p>
          قانون <strong>{{ law.countryName }}</strong> — دولة حسابك. تُخصم حصة
          الموظف من {{ WAGE_BASE_LABEL[law.insurance?.base ?? "total"] }} في كل
          مسير بنسبة شهره.
        </p>
      </div>
      <span
        v-if="law.insurance"
        :class="['badge', law.insurance.verified ? 'badge--active' : 'badge--pending']"
      >
        {{
          law.insurance.verified
            ? `مراجَعة ${monthText(law.reviewedOn)}`
            : "نسب غير مؤكدة"
        }}
      </span>
    </header>

    <p v-if="!law.insurance" class="ins__note">
      لا نظام تأمينات إلزامياً للقطاع الخاص في {{ law.countryName }}. إن كانت
      شركتك مشتركة في صندوق، اختر «نسب مخصصة».
    </p>
    <p v-else-if="!law.insurance.verified" class="ins__note is-warning">
      لم نتأكد من هذه النسب بمصدر حديث، فهي <strong>مقفولة</strong> ولا تُخصم من
      أحد حتى تراجعها وتفعّلها بنفسك.
    </p>
    <p v-else-if="law.reviewDue" class="ins__note is-warning">
      مرّت سنة على آخر مراجعة لهذه النسب: تأكد أنها لم تتغير.
    </p>

    <label class="ins__switch">
      <input
        type="checkbox"
        :checked="form.insuranceEnabled"
        :disabled="!law.insurance && form.insuranceMode === 'law'"
        @change="
          set({
            insuranceEnabled: ($event.target as HTMLInputElement).checked,
          })
        "
      />
      <span>خصم التأمينات في مسير الرواتب</span>
    </label>

    <template v-if="form.insuranceEnabled || form.insuranceMode === 'custom'">
      <div class="ins__modes" role="radiogroup" aria-label="مصدر النسب">
        <label
          v-for="mode in MODES"
          :key="mode.value"
          class="ins__mode"
          :class="{
            'is-active': form.insuranceMode === mode.value,
            'is-disabled': mode.value === 'law' && !hasLaw,
          }"
        >
          <input
            type="radio"
            name="insurance-mode"
            :value="mode.value"
            :checked="form.insuranceMode === mode.value"
            :disabled="mode.value === 'law' && !hasLaw"
            @change="pickMode(mode.value)"
          />
          <span>
            <strong>{{ mode.label }}</strong>
            <small>{{ mode.hint }}</small>
          </span>
        </label>
      </div>

      <!-- نسب القانون: للعرض، وتتحدث بتواريخها -->
      <div v-if="form.insuranceMode === 'law'" class="ins__groups">
        <article v-for="g in groups" :key="g.label" class="ins__group">
          <h3>{{ g.label }}</h3>
          <p v-if="!g.cohorts.length" class="ins__none">
            لا تأمينات عليه في {{ law.countryName }}.
          </p>
          <div v-for="c in g.cohorts" :key="c.key" class="ins__cohort">
            <div v-if="g.cohorts.length > 1" class="ins__cohort-name">
              <strong>{{ c.name }}</strong>
              <small v-if="c.hint">{{ c.hint }}</small>
            </div>
            <table>
              <thead>
                <tr>
                  <th>الفرع</th>
                  <th>الموظف</th>
                  <th>المنشأة</th>
                  <th>الحدّان</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="b in c.branches" :key="b.key">
                  <td>
                    {{ b.name }}
                    <small v-if="b.next">
                      من {{ monthText(b.next.from) }}:
                      <bdi
                        v-if="
                          b.next.employee !== b.employee ||
                          b.next.employer !== b.employer
                        "
                        dir="ltr"
                        >{{ b.next.employee }}% + {{ b.next.employer }}%</bdi
                      >
                      <template v-else>{{ rangeText(b.next) }}</template>
                    </small>
                  </td>
                  <td>{{ b.employee }}%</td>
                  <td>{{ b.employer }}%</td>
                  <td>{{ limitsText(b) }}</td>
                </tr>
              </tbody>
              <tfoot>
                <tr>
                  <td>المجموع</td>
                  <td>{{ c.employee }}%</td>
                  <td>{{ c.employer }}%</td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </article>
      </div>

      <!-- نسب الشركة -->
      <div v-else class="ins__grid">
        <div class="form-group">
          <label>تُحسب من</label>
          <select
            class="form-select"
            :value="form.insuranceBase || law.insurance?.base || 'total'"
            @change="
              set({
                insuranceBase: ($event.target as HTMLSelectElement)
                  .value as WageBase,
              })
            "
          >
            <option
              v-for="(label, key) in WAGE_BASE_LABEL"
              :key="key"
              :value="key"
            >
              {{ label }}
            </option>
          </select>
        </div>
        <div v-for="f in RATE_FIELDS" :key="f.key" class="form-group">
          <label>{{ f.label() }}</label>
          <StbNumberInput
            :model-value="form[f.key]"
            min="0"
            max="50"
            step="0.25"
            class="form-input"
            @update:model-value="set({ [f.key]: Number($event) || 0 })"
          />
        </div>
        <div class="form-group">
          <label>أقل أجر يُحسب عليه (فارغ = بلا حد)</label>
          <StbNumberInput
            :model-value="form.insuranceMinBase ?? ''"
            min="0"
            class="form-input"
            @update:model-value="set({ insuranceMinBase: orNull($event) })"
          />
        </div>
        <div class="form-group">
          <label>أقصى أجر يُحسب عليه (فارغ = بلا حد)</label>
          <StbNumberInput
            :model-value="form.insuranceMaxBase ?? ''"
            min="0"
            class="form-input"
            @update:model-value="set({ insuranceMaxBase: orNull($event) })"
          />
        </div>
      </div>
    </template>

    <ul v-if="law.insurance?.notes.length" class="ins__notes">
      <li v-for="note in law.insurance.notes" :key="note">{{ note }}</li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import { computed } from "vue";
import type { InsuranceBranch, LaborLaw, WageBase } from "@/types/labor";

export interface InsuranceForm {
  insuranceEnabled: boolean;
  insuranceMode: "law" | "custom";
  insuranceBase: WageBase | null;
  citizenEmployeeRate: number;
  citizenEmployerRate: number;
  expatEmployeeRate: number;
  expatEmployerRate: number;
  insuranceMinBase: number | null;
  insuranceMaxBase: number | null;
}

const props = defineProps<{ law: LaborLaw }>();
const form = defineModel<InsuranceForm>({ required: true });

const set = (patch: Partial<InsuranceForm>) => {
  form.value = { ...form.value, ...patch };
};
const orNull = (value: unknown): number | null =>
  value === "" || value === null || value === undefined ? null : Number(value);

const hasLaw = computed(
  () =>
    !!props.law.insurance &&
    (props.law.insurance.citizen.length > 0 ||
      props.law.insurance.expat.length > 0),
);

const MODES = [
  {
    value: "law" as const,
    label: "نسب القانون",
    hint: "تتغير وحدها في تواريخها المعلنة",
  },
  {
    value: "custom" as const,
    label: "نسب مخصصة",
    hint: "تكتبها شركتك، ولا تتغير إلا بيدها",
  },
];

const labels = computed(() => props.law.labels.nationality);
const RATE_FIELDS: {
  key:
    | "citizenEmployeeRate"
    | "citizenEmployerRate"
    | "expatEmployeeRate"
    | "expatEmployerRate";
  label: () => string;
}[] = [
  { key: "citizenEmployeeRate", label: () => `${labels.value.saudi} — حصته %` },
  {
    key: "citizenEmployerRate",
    label: () => `${labels.value.saudi} — حصة المنشأة %`,
  },
  {
    key: "expatEmployeeRate",
    label: () => `${labels.value.non_saudi} — حصته %`,
  },
  {
    key: "expatEmployerRate",
    label: () => `${labels.value.non_saudi} — حصة المنشأة %`,
  },
];

const groups = computed(() => [
  { label: labels.value.saudi, cohorts: props.law.insurance?.citizen ?? [] },
  { label: labels.value.non_saudi, cohorts: props.law.insurance?.expat ?? [] },
]);

/** المخصصة تبدأ من نسب القانون لا من أرقام دولة أخرى */
const pickMode = (mode: "law" | "custom") => {
  const { insurance } = props.law;
  if (mode === "custom" && form.value.insuranceMode === "law" && insurance) {
    const rates = (group: "citizen" | "expat") => insurance[group][0];
    // حدّان يخصان فرعاً دون غيره لا يُعمَّمان على المجموع (CNSS المغرب وحده بسقف)
    const branches = insurance.citizen[0]?.branches ?? [];
    const [first] = branches;
    const shared = branches.every(
      (b) => b.floor === first?.floor && b.ceiling === first?.ceiling,
    );
    const limits = shared ? first : undefined;
    set({
      insuranceMode: mode,
      insuranceBase: insurance.base,
      citizenEmployeeRate: rates("citizen")?.employee ?? 0,
      citizenEmployerRate: rates("citizen")?.employer ?? 0,
      expatEmployeeRate: rates("expat")?.employee ?? 0,
      expatEmployerRate: rates("expat")?.employer ?? 0,
      insuranceMinBase: limits?.floor ?? null,
      insuranceMaxBase: limits?.ceiling ?? null,
    });
    return;
  }
  set({ insuranceMode: mode });
};

const monthText = (month: string) =>
  new Date(`${month}-01T00:00:00`).toLocaleDateString(
    "ar-u-nu-latn-ca-gregory",
    { month: "long", year: "numeric" },
  );

const rangeText = (b: { floor: number | null; ceiling: number | null }) =>
  [
    b.floor !== null ? `من ${formatNumber(b.floor)}` : "",
    b.ceiling !== null ? `حتى ${formatNumber(b.ceiling)}` : "",
  ]
    .filter(Boolean)
    .join(" ");

const limitsText = (b: InsuranceBranch): string => {
  const range = rangeText(b);
  const parts: string[] = range ? [range] : [];
  if (b.service?.to) parts.push(`أول ${b.service.to} سنوات`);
  if (b.service?.from) parts.push(`بعد ${b.service.from} سنوات`);
  if (b.base !== props.law.insurance?.base) {
    parts.push(`من ${WAGE_BASE_LABEL[b.base]}`);
  }
  return parts.join("، ") || "بلا حد";
};
</script>

<style lang="scss" scoped>
@use "~/assets/scss/mixins" as *;

.ins {
  display: flex;
  flex-direction: column;
  gap: $space-4;
  padding: $space-5;

  &__head {
    @include flex(row, flex-start, space-between, $space-3);

    h2 {
      margin: 0;
      font-size: $font-size-base;
      font-weight: 600;
    }

    p {
      margin: 4px 0 0;
      color: $stb-text-muted;
      font-size: $font-size-sm;
    }

    strong {
      color: $stb-text-primary;
      font-weight: 600;
    }

    .badge {
      flex-shrink: 0;
    }
  }

  &__note {
    margin: 0;
    padding: $space-3;
    border-radius: $radius-md;
    background: $stb-surface;
    color: $stb-text-secondary;
    font-size: $font-size-sm;

    &.is-warning {
      background: $stb-warning-soft;
      color: $stb-warning;
    }
  }

  &__switch {
    @include flex(row, center, flex-start, $space-3);
    font-size: $font-size-sm;
    cursor: pointer;

    input {
      accent-color: $stb-primary;
    }
  }

  &__modes {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: $space-3;
  }

  &__mode {
    @include flex(row, flex-start, flex-start, $space-3);
    padding: $space-3 $space-4;
    border: 1px solid $stb-border;
    border-radius: $radius-md;
    cursor: pointer;

    input {
      margin-top: 4px;
      accent-color: $stb-primary;
    }

    strong {
      display: block;
      font-size: $font-size-sm;
      font-weight: 600;
    }

    small {
      color: $stb-text-muted;
      font-size: $font-size-xs;
    }

    &.is-active {
      border-color: $stb-accent;
      background: $stb-brand-soft;
    }

    &.is-disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
  }

  &__groups {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(340px, 1fr));
    gap: $space-5;

    @include respond-to("sm") {
      grid-template-columns: 1fr;
    }
  }

  &__group {
    min-width: 0;

    h3 {
      margin: 0 0 $space-2;
      font-size: $font-size-sm;
      font-weight: 600;
    }
  }

  &__none {
    margin: 0;
    color: $stb-text-muted;
    font-size: $font-size-sm;
  }

  &__cohort + &__cohort {
    margin-top: $space-4;
  }

  &__cohort-name {
    margin-bottom: $space-1;
    font-size: $font-size-sm;

    strong {
      font-weight: 500;
    }

    small {
      display: block;
      color: $stb-text-muted;
      font-size: $font-size-xs;
    }
  }

  table {
    width: 100%;
    border-collapse: collapse;
    font-size: $font-size-sm;
    font-variant-numeric: tabular-nums;
  }

  th,
  td {
    padding: $space-2;
    border-bottom: 1px solid $stb-border;
    text-align: start;
    vertical-align: top;
  }

  th {
    color: $stb-text-muted;
    font-size: $font-size-xs;
    font-weight: 500;
  }

  td small {
    display: block;
    color: $stb-text-muted;
    font-size: $font-size-xs;
  }

  tfoot td {
    border-bottom: 0;
    font-weight: 600;
  }

  &__grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
    gap: $space-4;
  }

  &__notes {
    margin: 0;
    padding-inline-start: $space-4;
    color: $stb-text-muted;
    font-size: $font-size-xs;

    li + li {
      margin-top: 4px;
    }
  }
}
</style>

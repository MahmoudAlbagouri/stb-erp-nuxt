<!--
  PosPartyPicker — اختيار عميل أو مورد بالبحث (بلا إنترنت): بالاسم مع توحيد
  الكتابة العربية، أو بالهاتف بأي صيغة، أو بالكود/الرقم الضريبي. الأسهم و
  Enter للاختيار، وEsc للإغلاق. بديل القائمة المنسدلة الطويلة في الكاشير.
  حدث ‎search‎ لمن يكمل خياراته من السيرفر، وslot ‎empty‎ لما يظهر بلا نتائج.
-->
<template>
  <div
    ref="root"
    class="party-picker"
    :class="{ 'is-open': open, 'is-inline': inline, 'has-value': selected }"
  >
    <div class="party-picker__field">
      <Search :size="15" class="party-picker__icon" />
      <input
        ref="input"
        v-model="query"
        class="form-input"
        :placeholder="selected ? selected.name : placeholder"
        autocomplete="off"
        role="combobox"
        :disabled="disabled"
        :aria-expanded="open"
        @focus="openList"
        @input="onInput"
        @keydown.down.prevent="move(1)"
        @keydown.up.prevent="move(-1)"
        @keydown.enter.prevent="pickActive"
        @keydown.esc.prevent="closeList"
      />
      <button
        v-if="modelValue && allowEmpty && !disabled"
        type="button"
        class="btn btn--ghost btn--icon party-picker__clear"
        :title="`رجوع إلى ${emptyLabel}`"
        @click="pick('')"
      >
        <X :size="14" />
      </button>
    </div>
    <p v-if="selected && !open && !inline" class="party-picker__selected">
      {{ selected.name }}
      <span v-if="selected.phone" dir="ltr">{{ selected.phone }}</span>
    </p>

    <ul v-if="open" class="party-picker__list" role="listbox">
      <li
        v-if="allowEmpty && !query"
        :class="{ 'is-active': active === -1 }"
        @mousedown.prevent="pick('')"
      >
        {{ emptyLabel }}
      </li>
      <li
        v-for="(o, i) in matches"
        :key="o.id"
        :class="{
          'is-active': active === i,
          'is-selected': o.id === modelValue,
        }"
        role="option"
        @mousedown.prevent="pick(o.id)"
      >
        <span class="party-picker__name">{{ o.name }}</span>
        <span v-if="o.phone || o.sub" class="party-picker__sub" dir="auto">
          {{ [o.phone, o.sub].filter(Boolean).join(" · ") }}
        </span>
      </li>
      <li v-if="!matches.length" class="party-picker__none">
        لا نتائج لـ «{{ query }}»
        <slot name="empty" :search="query.trim()" :close="closeList" />
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { Search, X } from "lucide-vue-next";

export interface PartyOption {
  id: string;
  name: string;
  phone?: string | null;
  /** كود أو رقم ضريبي: يُبحث به حرفياً */
  code?: string | null;
  /** سطر ثانٍ (الرصيد مثلاً) */
  sub?: string | null;
}

const props = withDefaults(
  defineProps<{
    modelValue: string;
    options: PartyOption[];
    placeholder?: string;
    /** يسمح بلا اختيار (عميل نقدي) */
    allowEmpty?: boolean;
    emptyLabel?: string;
    /** المختار يظهر في الحقل نفسه بلون النص، لا في سطر تحته */
    inline?: boolean;
    /** النموذج لا يُحفظ بلا اختيار */
    required?: boolean;
    disabled?: boolean;
  }>(),
  {
    placeholder: "ابحث بالاسم أو الهاتف...",
    allowEmpty: false,
    emptyLabel: "بلا اختيار",
    inline: false,
    required: false,
    disabled: false,
  },
);

const emit = defineEmits<{
  "update:modelValue": [value: string];
  search: [query: string];
}>();

/** أقصى نتائج تُعرض (الآلاف لا تُرسم دفعة واحدة) */
const MAX_RESULTS = 50;

const root = ref<HTMLElement | null>(null);
const input = ref<HTMLInputElement | null>(null);
const query = ref("");
const open = ref(false);
const active = ref(0);

const selected = computed(
  () => props.options.find((o) => o.id === props.modelValue) ?? null,
);

// تحقق المتصفح نفسه: النموذج يقف عند الحقل كأي حقل مطلوب
const syncValidity = () =>
  input.value?.setCustomValidity(
    props.required && !props.modelValue ? "اختر من القائمة" : "",
  );
watch(() => [props.required, props.modelValue], syncValidity, {
  flush: "post",
});

const matches = computed(() =>
  props.options
    .filter((o) =>
      matchesSearch(query.value, {
        text: [o.name],
        phone: [o.phone],
        exact: [o.code],
      }),
    )
    .slice(0, MAX_RESULTS),
);

const openList = () => {
  open.value = true;
  active.value = props.allowEmpty && !query.value ? -1 : 0;
};

const onInput = () => {
  openList();
  emit("search", query.value.trim());
};

const closeList = () => {
  open.value = false;
  query.value = "";
};

const move = (step: number) => {
  if (!open.value) return openList();
  const min = props.allowEmpty && !query.value ? -1 : 0;
  const max = matches.value.length - 1;
  active.value = Math.min(max, Math.max(min, active.value + step));
};

const pick = (id: string) => {
  emit("update:modelValue", id);
  closeList();
  input.value?.blur();
};

const pickActive = () => {
  if (active.value === -1) return pick("");
  const option = matches.value[active.value];
  if (option) pick(option.id);
};

const onOutside = (event: MouseEvent) => {
  if (open.value && !root.value?.contains(event.target as Node)) closeList();
};

onMounted(() => {
  syncValidity();
  document.addEventListener("mousedown", onOutside);
});
onBeforeUnmount(() => document.removeEventListener("mousedown", onOutside));

defineExpose({ focus: () => input.value?.focus() });
</script>

<style scoped lang="scss">
.party-picker {
  position: relative;
  flex: 1;
  min-width: 0;

  &__field {
    position: relative;
    display: flex;
    align-items: center;

    .form-input {
      padding-inline-start: 2rem;
    }
  }

  &__icon {
    position: absolute;
    inset-inline-start: $space-2;
    color: $stb-text-muted;
    pointer-events: none;
  }

  &__clear {
    position: absolute;
    inset-inline-end: $space-1;
  }

  // المختار في الحقل نفسه: بلون النص لا كتلميح
  &.is-inline.has-value .form-input::placeholder {
    color: $stb-text-primary;
    opacity: 1;
  }

  &__selected {
    margin: $space-1 0 0;
    font-size: $font-size-xs;
    color: $stb-text-secondary;

    span {
      margin-inline-start: $space-2;
      color: $stb-text-muted;
    }
  }

  &__list {
    position: absolute;
    z-index: 30;
    inset-inline: 0;
    top: calc(100% + 4px);
    max-height: 18rem;
    margin: 0;
    padding: $space-1;
    overflow-y: auto;
    list-style: none;
    background: $stb-surface;
    border: 1px solid $stb-border;
    border-radius: $radius-md;
    box-shadow: 0 8px 24px rgb(0 0 0 / 12%);

    li {
      display: flex;
      flex-direction: column;
      gap: 2px;
      padding: $space-2 $space-3;
      border-radius: $radius-sm;
      cursor: pointer;

      &.is-active {
        background: $stb-surface-2;
      }

      &.is-selected .party-picker__name {
        font-weight: 600;
        color: $stb-primary;
      }
    }
  }

  &__sub {
    font-size: $font-size-xs;
    color: $stb-text-muted;
  }

  &__none {
    color: $stb-text-muted;
    cursor: default !important;
  }
}
</style>

<!--
  PartyField — حقل العميل أو المورد في نماذج المستندات: بحث بالاسم أو الهاتف في
  القائمة المحمّلة، ثم على السيرفر لما ليس فيها. quick-add يفتح إضافة سريعة
  دون مغادرة المستند. حدث ‎pick‎ لاختيار المستخدم وحده (لا لتعبئة النموذج).

  <PartyField v-model="form.customerId" kind="customer" required quick-add />
-->
<template>
  <div class="party-field">
    <PosPartyPicker
      ref="picker"
      inline
      :model-value="modelValue"
      :options="options"
      :placeholder="
        kind === 'customer'
          ? 'ابحث باسم العميل أو هاتفه...'
          : 'ابحث باسم المورد أو هاتفه...'
      "
      :allow-empty="allowEmpty"
      :empty-label="emptyLabel"
      :required="required"
      :disabled="disabled"
      @update:model-value="pick"
      @search="onSearch"
    >
      <template #empty="{ search, close }">
        <button
          v-if="quickAdd"
          v-can="managePermission"
          type="button"
          class="btn btn--sm btn--secondary"
          @mousedown.prevent
          @click="
            close();
            openAdd(search);
          "
        >
          <Plus :size="14" />
          {{ kind === "customer" ? "إضافته عميلاً جديداً" : "إضافته مورداً جديداً" }}
        </button>
      </template>
    </PosPartyPicker>
    <button
      v-if="quickAdd && !modelValue && !disabled"
      v-can="managePermission"
      type="button"
      class="entry-link"
      @click="openAdd('')"
    >
      <Plus :size="12" /> {{ kind === "customer" ? "عميل جديد" : "مورد جديد" }}
    </button>
    <template v-if="quickAdd">
      <CustomerQuickAdd
        v-if="kind === 'customer'"
        v-model="showAdd"
        :name="addName"
        @saved="onAdded"
      />
      <SupplierQuickAdd
        v-else
        v-model="showAdd"
        :name="addName"
        @saved="onAdded"
      />
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from "vue";
import { Plus } from "lucide-vue-next";
import type PosPartyPicker from "@/components/global/PosPartyPicker.vue";
import SupplierQuickAdd from "@/components/purchasing/SupplierQuickAdd.vue";
import CustomerQuickAdd from "@/components/sales/CustomerQuickAdd.vue";
import { usePurchasingStore } from "@/stores/purchasing";
import { useSalesStore } from "@/stores/sales";
import type { Supplier } from "@/types/purchasing";
import type { Customer } from "@/types/sales";

const props = withDefaults(
  defineProps<{
    modelValue: string;
    kind: "customer" | "supplier";
    required?: boolean;
    disabled?: boolean;
    /** بلا اختيار مسموح (عميل نقدي، كل العملاء) */
    allowEmpty?: boolean;
    emptyLabel?: string;
    /** إضافة سريعة من الحقل نفسه */
    quickAdd?: boolean;
  }>(),
  {
    required: false,
    disabled: false,
    allowEmpty: false,
    emptyLabel: "بلا اختيار",
    quickAdd: false,
  },
);

const emit = defineEmits<{
  "update:modelValue": [id: string];
  /** اختاره المستخدم بيده */
  pick: [id: string];
}>();

const SEARCH_DELAY_MS = 300;
const SEARCH_LIMIT = 20;

const sales = useSalesStore();
const purchasing = usePurchasingStore();
const picker = ref<InstanceType<typeof PosPartyPicker> | null>(null);

const managePermission = computed(() =>
  props.kind === "customer" ? PERMS.CUSTOMER_MANAGE : PERMS.SUPPLIER_MANAGE,
);

const options = computed(() =>
  props.kind === "customer"
    ? sales.customers.map((c) => ({
        id: c.id,
        name: c.name,
        phone: c.phone,
        code: c.taxNumber,
        sub: c.balance ? `عليه ${formatCurrency(c.balance)}` : null,
      }))
    : purchasing.suppliers.map((s) => ({
        id: s.id,
        name: s.name,
        phone: s.phone,
        code: s.taxNumber,
        sub: s.balance ? `المستحق ${formatCurrency(s.balance)}` : null,
      })),
);

/** القائمة المحمّلة محدودة: ما ليس فيها يُبحث عنه على السيرفر */
let timer: ReturnType<typeof setTimeout> | null = null;
const onSearch = (search: string) => {
  if (timer) clearTimeout(timer);
  if (search.length < 2) return;
  timer = setTimeout(async () => {
    const query = { search, isActive: "true", limit: SEARCH_LIMIT } as const;
    try {
      if (props.kind === "customer") {
        sales.rememberCustomers((await sales.fetchCustomers(query)).data);
      } else {
        purchasing.rememberSuppliers(
          (await purchasing.fetchSuppliers(query)).data,
        );
      }
    } catch {
      // البحث المحلي يكفي بلا اتصال
    }
  }, SEARCH_DELAY_MS);
};

const pick = async (id: string) => {
  emit("update:modelValue", id);
  // المستمع يقرأ النموذج بعد أن وصلته القيمة
  await nextTick();
  emit("pick", id);
};

// ─── الإضافة السريعة ──────────────────────────────────────────────────────────
const showAdd = ref(false);
const addName = ref("");
const openAdd = (name: string) => {
  addName.value = name;
  showAdd.value = true;
};
const onAdded = (party: Customer | Supplier) => {
  if (props.kind === "customer") sales.rememberCustomers([party as Customer]);
  else purchasing.rememberSuppliers([party as Supplier]);
  void pick(party.id);
};

onMounted(() => {
  const load =
    props.kind === "customer"
      ? sales.fetchCustomerOptions()
      : purchasing.fetchSupplierOptions();
  load.catch(() => {});
});
onBeforeUnmount(() => {
  if (timer) clearTimeout(timer);
});

defineExpose({ focus: () => picker.value?.focus() });
</script>

<style lang="scss" scoped>
.party-field {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
</style>

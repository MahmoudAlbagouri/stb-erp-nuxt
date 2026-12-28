<!--
  SalesOrderConfirm — تأكيد أمر بيع (يحجز بضاعته): من القائمة ومن صفحة الإدخال.
  نقص الرصيد قرار المستخدم: يؤكد ويُحجز الموجود، والباقي يُسلَّم حين يصل.

  <SalesOrderConfirm ref="confirmer" @confirmed="..." />  confirmer.confirm(id)
-->
<template>
  <ConfirmDialog
    v-model="showShortage"
    title="الرصيد لا يكفي الأمر كله"
    :message="message"
    confirm-text="تأكيد رغم النقص"
    :loading="loading"
    @confirm="run(orderId, true)"
  />
</template>

<script setup lang="ts">
import { ref } from "vue";
import { useToast } from "@/composables/useToast";
import { useSalesStore } from "@/stores/sales";
import type { SalesOrder } from "@/types/sales";

/** بداية رسالة السيرفر حين لا يكفي المتاح للتأكيد */
const SHORTAGE_PREFIX = "لا يكفي المتاح";

const emit = defineEmits<{ confirmed: [order: SalesOrder] }>();

const store = useSalesStore();
const toast = useToast();
const showShortage = ref(false);
const message = ref("");
const orderId = ref("");
const loading = ref(false);

const run = async (id: string, allowShortage = false): Promise<void> => {
  if (loading.value) return;
  loading.value = true;
  orderId.value = id;
  try {
    const order = await store.confirmOrder(id, allowShortage);
    showShortage.value = false;
    toast.success(
      allowShortage
        ? `تم تأكيد أمر البيع ${order.number} رغم النقص`
        : `تم تأكيد أمر البيع ${order.number} وحُجزت بضاعته`,
    );
    emit("confirmed", order);
  } catch (e) {
    const text = getErrorMessage(e, "تعذر تأكيد الأمر");
    if (!allowShortage && text.startsWith(SHORTAGE_PREFIX)) {
      message.value = `${text.split(". ")[0]}. تأكيد الأمر رغم النقص يحجز ما سيصل لاحقاً، ولا يمكن تسليم الناقص قبل وصوله.`;
      showShortage.value = true;
    } else {
      toast.error(text);
    }
  } finally {
    loading.value = false;
  }
};

defineExpose({ confirm: (id: string) => run(id) });
</script>

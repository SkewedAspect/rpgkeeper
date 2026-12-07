<!----------------------------------------------------------------------------------------------------------------------
  -- Block Widget - Card with title/content plus any configured extra properties for a block stat
  --
  -- Extra props are the structured fields a template author attaches to a block (e.g. a weapon's attack bonus, damage,
  -- critical). Each renders through StatRenderer using its own widget. The stored value is keyed by the prop's own id
  -- inside BlockValue.extraProps, but the rendered stat id is uniquified per block instance so DOM ids/labels don't
  -- collide when the same block renders across multiple list items.
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <div class="stat-block mb-2">
        <RpgkCard :title="stat.name">
            <BFormGroup label="Title" :label-for="`stat-${ stat.id }-title`">
                <BFormInput
                    :id="`stat-${ stat.id }-title`"
                    :model-value="blockValue.title"
                    :disabled="readonly"
                    @update:model-value="onBlockUpdate('title', $event)"
                />
            </BFormGroup>

            <StatRenderer
                v-for="prop in extraProps"
                :key="prop.id"
                :stat="renderPropDef(prop)"
                :model-value="extraPropValue(prop)"
                :readonly="readonly"
                @update:model-value="onExtraPropUpdate(prop.id, $event)"
            />

            <BFormGroup label="Content" :label-for="`stat-${ stat.id }-content`">
                <BFormTextarea
                    :id="`stat-${ stat.id }-content`"
                    :model-value="blockValue.content"
                    :disabled="readonly"
                    rows="3"
                    @update:model-value="onBlockUpdate('content', $event)"
                />
            </BFormGroup>
        </RpgkCard>
    </div>
</template>

<!--------------------------------------------------------------------------------------------------------------------->

<script lang="ts" setup>
    import { computed } from 'vue';

    // Models
    import { type BlockConfig, type BlockValue, type StatDefinition, zeroValue } from '../../../models.ts';

    // Components
    import RpgkCard from '@client/components/ui/rpgkCard.vue';
    import StatRenderer from '../statRenderer.vue';

    //------------------------------------------------------------------------------------------------------------------
    // Component Definition
    //------------------------------------------------------------------------------------------------------------------

    interface Props
    {
        stat : StatDefinition;
        modelValue : unknown;
        readonly : boolean;
    }

    const props = defineProps<Props>();
    const emit = defineEmits<{
        'update:modelValue' : [ value : unknown ]
    }>();

    //------------------------------------------------------------------------------------------------------------------
    // Computed Helpers
    //------------------------------------------------------------------------------------------------------------------

    const blockValue = computed<BlockValue>(() =>
    {
        const val = props.modelValue as BlockValue | undefined;
        return val ?? { title: '', content: '' };
    });

    const extraProps = computed<StatDefinition[]>(() => (props.stat.config as BlockConfig).extraProps ?? []);

    //------------------------------------------------------------------------------------------------------------------
    // Methods
    //------------------------------------------------------------------------------------------------------------------

    function onBlockUpdate(field : string, value : unknown) : void
    {
        emit('update:modelValue', { ...blockValue.value, [field]: value });
    }

    // Uniquify the rendered stat id so DOM ids/labels don't collide when the same block (with the same extraProp ids)
    // renders across multiple list items. Storage still keys off the original prop id.
    function renderPropDef(prop : StatDefinition) : StatDefinition
    {
        return { ...prop, id: `${ props.stat.id }__${ prop.id }` };
    }

    function propDefault(prop : StatDefinition) : unknown
    {
        const cfg = prop.config as { default ?: unknown };
        return cfg.default !== undefined ? cfg.default : zeroValue(prop.type);
    }

    function extraPropValue(prop : StatDefinition) : unknown
    {
        const stored = blockValue.value.extraProps?.[prop.id];
        return stored !== undefined ? stored : propDefault(prop);
    }

    function onExtraPropUpdate(propID : string, value : unknown) : void
    {
        const nextExtra = { ...blockValue.value.extraProps, [propID]: value };
        emit('update:modelValue', { ...blockValue.value, extraProps: nextExtra });
    }
</script>

<!--------------------------------------------------------------------------------------------------------------------->

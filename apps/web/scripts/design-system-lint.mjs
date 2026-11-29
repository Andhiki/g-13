const pointerUtility = /(?:^|[:!])(?:cursor-pointer|cursor-\[pointer\]|\[cursor:pointer\])!?$/;
const classHelpers = new Set(["clsx", "cn", "twMerge", "tv", "createTV"]);

function isClassValue(node) {
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (parent.type === "JSXAttribute") return parent.name.name === "className";
    if (parent.type === "CallExpression" && classHelpers.has(parent.callee.name)) return true;
    if (parent.type.endsWith("Statement")) return false;
  }
  return false;
}

function isPointerProperty({ key, value, computed }) {
  const name = computed || key.type === "Literal" ? key.value : key.name;
  if (name !== "cursor") return false;
  if (value.type === "TemplateLiteral" && value.expressions.length === 0) {
    return value.quasis[0].value.cooked === "pointer";
  }
  return value.value === "pointer";
}

const respectCursorPreference = {
  create(context) {
    function checkClasses(node, value) {
      if (value?.split(/\s+/).some((token) => pointerUtility.test(token)) && isClassValue(node)) {
        context.report({
          node,
          message: "Use the global cursor preference or the cursor-interactive utility.",
        });
      }
    }

    return {
      Literal(node) {
        if (typeof node.value === "string") checkClasses(node, node.value);
      },
      TemplateElement(node) {
        checkClasses(node, node.value.cooked);
      },
      Property(node) {
        if (isPointerProperty(node)) {
          context.report({
            node,
            message: "Use cursor: var(--interactive-cursor) for interactive styles.",
          });
        }
      },
    };
  },
};

const requireTypography = {
  create(context) {
    return {
      JSXOpeningElement(node) {
        if (node.name.type !== "JSXIdentifier" || !/^(h[1-6]|p)$/.test(node.name.name)) return;
        context.report({
          node: node.name,
          message: `Use Typography as="${node.name.name}" to preserve the element's semantics.`,
        });
      },
    };
  },
};

const sharedControls = {
  button:
    "Use Button, FancyButton, or CompactButton from @/ui. For a custom clickable surface, import Button from @ui-sdk/react/button as ButtonPrimitive.",
  input: "Use FormInput from @/ui/form-control, or SearchField from @/ui/search-field.",
  textarea: "Use FormTextarea from @/ui/form-control.",
  select: "Use Select from @/ui/select.",
};

const requireSharedControls = {
  create(context) {
    return {
      JSXOpeningElement(node) {
        if (node.name.type !== "JSXIdentifier") return;
        const message = sharedControls[node.name.name];
        if (message)
          context.report({ node: node.name, message: `Raw <${node.name.name}>. ${message}` });
      },
    };
  },
};

export default {
  meta: { name: "design-system" },
  rules: {
    "respect-cursor-preference": respectCursorPreference,
    "require-typography": requireTypography,
    "require-shared-controls": requireSharedControls,
  },
};

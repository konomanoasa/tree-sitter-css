export function publicTree(node, reasons = []) {
  if (node.type === "syntax_issue")
    reasons.push(node.firstNamedChild?.firstNamedChild?.type);
  if (node.isMissing) return [];
  const children = node.children.flatMap((child, index) =>
    publicTree(child, reasons).map((tree) => [
      node.fieldNameForChild(index),
      tree,
    ]),
  );
  if (node.isError) return children.map(([, tree]) => tree);
  return [
    [
      node.type,
      node.startIndex,
      node.endIndex,
      node.startPosition,
      node.endPosition,
      children,
    ],
  ];
}

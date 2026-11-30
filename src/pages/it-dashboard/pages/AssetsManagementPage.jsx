import React from "react";
import AssetsManagementWorkspace from "../../reports/ExecutiveAssetsManagementPage";

export default function AssetsManagementPage({
  theme = "light",
  onNavigatePage,
  assetAssignmentFilter = "all",
  onAssetAssignmentFilterChange,
}) {
  return (
    <AssetsManagementWorkspace
      embedded
      theme={theme}
      onNavigatePage={onNavigatePage}
      initialAssignmentFilter={assetAssignmentFilter}
      onAssignmentFilterChange={onAssetAssignmentFilterChange}
    />
  );
}

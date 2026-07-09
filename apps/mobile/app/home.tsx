import { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { router } from "expo-router";
import { useAuth } from "@/context/AuthContext";
import { authenticatedFetch } from "@/context/AuthContext";
import { ROLE_LABELS, type DoorIdentificationMethod } from "@pharos/shared";

interface MyBuilding {
  buildingId: string;
  buildingName: string;
  totalDoors: number;
  passed: number;
  failed: number;
  outOfCompliance: number;
  identificationMethods: DoorIdentificationMethod[];
  responsibilities: {
    canPerformTesting: boolean;
    canMonitorTesting: boolean;
  };
}

function isMonitorRole(role: string) {
  return (
    role === "block_manager" ||
    role === "block_management_assistant" ||
    role === "line_manager" ||
    role === "senior_staff" ||
    role === "admin"
  );
}

export default function HomeScreen() {
  const { user, logout } = useAuth();
  const [buildings, setBuildings] = useState<MyBuilding[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadBuildings = useCallback(async () => {
    const res = await authenticatedFetch("/api/my-buildings");
    if (res.ok) {
      const data = await res.json();
      setBuildings(data.buildings ?? []);
    }
  }, []);

  useEffect(() => {
    loadBuildings().finally(() => setLoading(false));
  }, [loadBuildings]);

  async function onRefresh() {
    setRefreshing(true);
    await loadBuildings();
    setRefreshing(false);
  }

  function openBuilding(building: MyBuilding) {
    if (building.responsibilities.canPerformTesting) {
      router.push(`/identify?buildingId=${building.buildingId}`);
    }
  }

  const showMonitorEmphasis = user ? isMonitorRole(user.role) : false;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#3b82f6" />
      }
    >
      <View style={styles.header}>
        <Text style={styles.greeting}>Hello, {user?.name}</Text>
        <Text style={styles.role}>{user ? ROLE_LABELS[user.role] : ""}</Text>
      </View>

      <Text style={styles.sectionTitle}>
        {showMonitorEmphasis ? "Your properties" : "Select a building"}
      </Text>
      <Text style={styles.sectionDesc}>
        {showMonitorEmphasis
          ? "Monitor compliance across your assigned buildings, or start an inspection where authorised."
          : "Choose a building to identify a door and begin an inspection."}
      </Text>

      {loading ? (
        <ActivityIndicator color="#3b82f6" size="large" style={{ marginVertical: 32 }} />
      ) : buildings.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>No buildings assigned</Text>
          <Text style={styles.emptyText}>
            Contact your administrator to be assigned to a property.
          </Text>
        </View>
      ) : (
        buildings.map((building) => (
          <TouchableOpacity
            key={building.buildingId}
            style={[
              styles.buildingCard,
              !building.responsibilities.canPerformTesting && styles.buildingCardStatic,
            ]}
            onPress={() => openBuilding(building)}
            disabled={!building.responsibilities.canPerformTesting}
            activeOpacity={building.responsibilities.canPerformTesting ? 0.7 : 1}
          >
            <View style={styles.buildingHeader}>
              <Text style={styles.buildingName}>{building.buildingName}</Text>
              {building.outOfCompliance > 0 ? (
                <View style={styles.warningBadge}>
                  <Text style={styles.warningBadgeText}>
                    {building.outOfCompliance} out of compliance
                  </Text>
                </View>
              ) : (
                <View style={styles.okBadge}>
                  <Text style={styles.okBadgeText}>Compliant</Text>
                </View>
              )}
            </View>

            <View style={styles.statsRow}>
              <Text style={styles.stat}>{building.totalDoors} doors</Text>
              <Text style={[styles.stat, { color: "#22c55e" }]}>{building.passed} passed</Text>
              <Text style={[styles.stat, { color: "#ef4444" }]}>{building.failed} failed</Text>
            </View>

            <Text style={styles.actionHint}>
              {building.responsibilities.canPerformTesting
                ? "Tap to start inspection →"
                : building.responsibilities.canMonitorTesting
                  ? "Monitoring — compliance summary above"
                  : "View only"}
            </Text>
          </TouchableOpacity>
        ))
      )}

      <TouchableOpacity style={styles.logoutButton} onPress={logout}>
        <Text style={styles.logoutText}>Sign out</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0f1419" },
  content: { padding: 20, paddingBottom: 40 },
  header: { marginBottom: 24 },
  greeting: { fontSize: 22, fontWeight: "700", color: "#e8edf4" },
  role: { color: "#8b9cb3", marginTop: 4 },
  sectionTitle: { fontSize: 18, fontWeight: "600", color: "#e8edf4", marginBottom: 6 },
  sectionDesc: { color: "#8b9cb3", lineHeight: 22, marginBottom: 16 },
  buildingCard: {
    backgroundColor: "#1a2332",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#2d3a4f",
  },
  buildingCardStatic: { opacity: 0.95 },
  buildingHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 10,
    gap: 8,
  },
  buildingName: { fontSize: 17, fontWeight: "600", color: "#e8edf4", flex: 1 },
  warningBadge: {
    backgroundColor: "#422006",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  warningBadgeText: { color: "#fbbf24", fontSize: 12, fontWeight: "600" },
  okBadge: {
    backgroundColor: "#14532d",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  okBadgeText: { color: "#86efac", fontSize: 12, fontWeight: "600" },
  statsRow: { flexDirection: "row", gap: 16, marginBottom: 10 },
  stat: { color: "#8b9cb3", fontSize: 14 },
  actionHint: { color: "#3b82f6", fontSize: 14, fontWeight: "500" },
  emptyCard: {
    backgroundColor: "#1a2332",
    borderRadius: 12,
    padding: 24,
    borderWidth: 1,
    borderColor: "#2d3a4f",
    marginBottom: 24,
  },
  emptyTitle: { fontSize: 16, fontWeight: "600", color: "#e8edf4", marginBottom: 8 },
  emptyText: { color: "#8b9cb3", lineHeight: 22 },
  logoutButton: {
    alignItems: "center",
    padding: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#2d3a4f",
    marginTop: 12,
  },
  logoutText: { color: "#8b9cb3" },
});

import { useState, useEffect, useMemo } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  ScrollView,
  ActivityIndicator,
  Alert,
  Image,
} from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { router, useLocalSearchParams } from "expo-router";
import { authenticatedFetch } from "@/context/AuthContext";
import { API_URL } from "@/lib/config";
import {
  IDENTIFICATION_METHOD_LABELS,
  METHOD_TO_MOBILE_KEY,
  type DoorIdentificationMethod,
} from "@pharos/shared";

type Method = "qr" | "rfid" | "manual" | "plan";

interface BuildingOption {
  id: string;
  name: string;
  identificationMethods: DoorIdentificationMethod[];
}

const ALL_METHODS: { key: Method; method: DoorIdentificationMethod; desc: string }[] = [
  { key: "qr", method: "qr_code", desc: "Scan QR label on door" },
  { key: "rfid", method: "rfid_nfc", desc: "Read embedded tag" },
  { key: "plan", method: "floor_plan", desc: "Tap door on uploaded plan" },
  { key: "manual", method: "manual", desc: "Enter door reference" },
];

export default function IdentifyScreen() {
  const { buildingId: paramBuildingId } = useLocalSearchParams<{ buildingId?: string }>();
  const [method, setMethod] = useState<Method>("manual");
  const [scanning, setScanning] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();
  const [manualRef, setManualRef] = useState("");
  const [buildingId, setBuildingId] = useState("");
  const [buildingName, setBuildingName] = useState("");
  const [buildingCatalog, setBuildingCatalog] = useState<BuildingOption[]>([]);
  const [availableMethods, setAvailableMethods] = useState<DoorIdentificationMethod[]>(["manual"]);
  const [rfidTag, setRfidTag] = useState("");
  const [floorPlans, setFloorPlans] = useState<
    {
      id: string;
      name: string;
      imagePath: string;
      fireDoors: { id: string; doorRef: string; planX?: number; planY?: number }[];
    }[]
  >([]);
  const [loading, setLoading] = useState(false);
  const [initLoading, setInitLoading] = useState(true);

  const buildingLocked = !!paramBuildingId;

  useEffect(() => {
    authenticatedFetch("/api/my-buildings")
      .then((r) => r.json())
      .then((data) => {
        const list: BuildingOption[] = (data.buildings ?? []).map(
          (b: {
            buildingId: string;
            buildingName: string;
            identificationMethods: DoorIdentificationMethod[];
          }) => ({
            id: b.buildingId,
            name: b.buildingName,
            identificationMethods: b.identificationMethods,
          })
        );
        setBuildingCatalog(list);

        const targetId = paramBuildingId ?? (list.length === 1 ? list[0].id : "");
        if (targetId) {
          setBuildingId(targetId);
        }
      })
      .finally(() => setInitLoading(false));
  }, [paramBuildingId]);

  useEffect(() => {
    if (!buildingId) return;
    const target = buildingCatalog.find((b) => b.id === buildingId);
    if (!target) return;

    setBuildingName(target.name);
    setAvailableMethods(target.identificationMethods);
    const firstMethod = target.identificationMethods[0];
    if (firstMethod) {
      setMethod(METHOD_TO_MOBILE_KEY[firstMethod]);
    }
  }, [buildingId, buildingCatalog]);

  useEffect(() => {
    if (buildingId) {
      authenticatedFetch(`/api/floor-plans?buildingId=${buildingId}`)
        .then((r) => r.json())
        .then((data) => setFloorPlans(data.floorPlans ?? []));
    }
  }, [buildingId]);

  const methods = useMemo(
    () =>
      ALL_METHODS.filter((m) => availableMethods.includes(m.method)).map((m) => ({
        key: m.key,
        label: IDENTIFICATION_METHOD_LABELS[m.method],
        desc: m.desc,
      })),
    [availableMethods]
  );

  async function lookupDoor(params: string) {
    setLoading(true);
    const res = await authenticatedFetch(`/api/doors/lookup?${params}`);
    setLoading(false);

    if (res.status === 403) {
      Alert.alert("Not authorised", "You do not have access to inspect doors at this building.");
      return;
    }

    if (!res.ok) {
      Alert.alert(
        "Door not found",
        "Check the ID and try again, or register the door in the web portal first."
      );
      return;
    }

    const { door } = await res.json();
    router.push(`/inspect/${door.id}`);
  }

  function handleBarCodeScanned({ data }: { data: string }) {
    setScanning(false);
    lookupDoor(`qr=${encodeURIComponent(data)}`);
  }

  async function handleManualLookup() {
    if (!manualRef || !buildingId) {
      Alert.alert("Missing fields", "Select a building and enter a door reference.");
      return;
    }
    lookupDoor(`ref=${encodeURIComponent(manualRef)}&buildingId=${buildingId}`);
  }

  async function handleRfidLookup() {
    if (!rfidTag) {
      Alert.alert("Missing tag", "Enter or scan the RFID/NFC tag ID.");
      return;
    }
    lookupDoor(`rfid=${encodeURIComponent(rfidTag)}`);
  }

  function selectDoorFromPlan(doorId: string) {
    router.push(`/inspect/${doorId}`);
  }

  if (initLoading) {
    return (
      <View style={[styles.container, styles.centered]}>
        <ActivityIndicator color="#3b82f6" size="large" />
      </View>
    );
  }

  if (!buildingId && buildingLocked) {
    return (
      <View style={[styles.container, styles.centered, styles.content]}>
        <Text style={styles.heading}>Building not found</Text>
        <Text style={styles.hint}>You may not have access to this building.</Text>
        <TouchableOpacity style={styles.button} onPress={() => router.back()}>
          <Text style={styles.buttonText}>Go back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {buildingName ? <Text style={styles.buildingTitle}>{buildingName}</Text> : null}
      <Text style={styles.heading}>How are you identifying this door?</Text>

      {methods.length === 0 ? (
        <Text style={styles.hint}>No identification methods available for this building.</Text>
      ) : (
        <View style={styles.methodGrid}>
          {methods.map((m) => (
            <TouchableOpacity
              key={m.key}
              style={[styles.methodCard, method === m.key && styles.methodActive]}
              onPress={() => setMethod(m.key)}
            >
              <Text style={styles.methodLabel}>{m.label}</Text>
              <Text style={styles.methodDesc}>{m.desc}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {loading && (
        <ActivityIndicator color="#3b82f6" size="large" style={{ marginVertical: 20 }} />
      )}

      {method === "qr" && (
        <View style={styles.section}>
          {!permission?.granted ? (
            <TouchableOpacity style={styles.button} onPress={requestPermission}>
              <Text style={styles.buttonText}>Allow camera access</Text>
            </TouchableOpacity>
          ) : scanning ? (
            <View style={styles.scannerWrap}>
              <CameraView
                style={styles.scanner}
                barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
                onBarcodeScanned={handleBarCodeScanned}
              />
              <TouchableOpacity style={styles.cancelScan} onPress={() => setScanning(false)}>
                <Text style={styles.buttonText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity style={styles.button} onPress={() => setScanning(true)}>
              <Text style={styles.buttonText}>Open QR scanner</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {method === "rfid" && (
        <View style={styles.section}>
          <Text style={styles.hint}>
            Hold your device near the embedded NFC/RFID tag. Enter the tag ID below if
            auto-read is unavailable.
          </Text>
          <TextInput
            style={styles.input}
            placeholder="NFC tag ID (e.g. NFC-ENG-1-02)"
            placeholderTextColor="#8b9cb3"
            value={rfidTag}
            onChangeText={setRfidTag}
          />
          <TouchableOpacity style={styles.button} onPress={handleRfidLookup}>
            <Text style={styles.buttonText}>Look up tag</Text>
          </TouchableOpacity>
        </View>
      )}

      {method === "manual" && (
        <View style={styles.section}>
          {!buildingLocked && (
            <>
              <Text style={styles.label}>Building</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={{ marginBottom: 12 }}
              >
                {buildingCatalog.map((b) => (
                  <TouchableOpacity
                    key={b.id}
                    style={[styles.chip, buildingId === b.id && styles.chipActive]}
                    onPress={() => setBuildingId(b.id)}
                  >
                    <Text
                      style={[styles.chipText, buildingId === b.id && styles.chipTextActive]}
                    >
                      {b.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </>
          )}
          <TextInput
            style={styles.input}
            placeholder="Door reference (e.g. FD-GF-01)"
            placeholderTextColor="#8b9cb3"
            value={manualRef}
            onChangeText={setManualRef}
            autoCapitalize="characters"
          />
          <TouchableOpacity style={styles.button} onPress={handleManualLookup}>
            <Text style={styles.buttonText}>Find door</Text>
          </TouchableOpacity>
        </View>
      )}

      {method === "plan" && (
        <View style={styles.section}>
          {!buildingLocked && (
            <>
              <Text style={styles.label}>Building</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={{ marginBottom: 12 }}
              >
                {buildingCatalog.map((b) => (
                  <TouchableOpacity
                    key={b.id}
                    style={[styles.chip, buildingId === b.id && styles.chipActive]}
                    onPress={() => setBuildingId(b.id)}
                  >
                    <Text
                      style={[styles.chipText, buildingId === b.id && styles.chipTextActive]}
                    >
                      {b.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </>
          )}
          {floorPlans.map((plan) => (
            <View key={plan.id} style={styles.planCard}>
              <Text style={styles.planName}>{plan.name}</Text>
              <View style={styles.planImageWrap}>
                <Image
                  source={{ uri: `${API_URL}${plan.imagePath}` }}
                  style={styles.planImage}
                  resizeMode="contain"
                />
                {plan.fireDoors.map((door) =>
                  door.planX != null && door.planY != null ? (
                    <TouchableOpacity
                      key={door.id}
                      style={[
                        styles.planMarker,
                        { left: `${door.planX}%`, top: `${door.planY}%` },
                      ]}
                      onPress={() => selectDoorFromPlan(door.id)}
                    >
                      <Text style={styles.markerText}>{door.doorRef}</Text>
                    </TouchableOpacity>
                  ) : null
                )}
              </View>
              {plan.fireDoors.length === 0 && (
                <Text style={styles.hint}>No doors mapped on this plan yet.</Text>
              )}
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0f1419" },
  content: { padding: 20, paddingBottom: 40 },
  centered: { justifyContent: "center", alignItems: "center" },
  buildingTitle: {
    fontSize: 14,
    color: "#8b9cb3",
    marginBottom: 4,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  heading: { fontSize: 18, fontWeight: "600", color: "#e8edf4", marginBottom: 16 },
  methodGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 20 },
  methodCard: {
    width: "47%",
    backgroundColor: "#1a2332",
    borderRadius: 10,
    padding: 14,
    borderWidth: 1,
    borderColor: "#2d3a4f",
  },
  methodActive: { borderColor: "#3b82f6", backgroundColor: "#1e3a5f" },
  methodLabel: { color: "#e8edf4", fontWeight: "600", marginBottom: 4 },
  methodDesc: { color: "#8b9cb3", fontSize: 12 },
  section: { marginTop: 8 },
  button: {
    backgroundColor: "#3b82f6",
    borderRadius: 8,
    padding: 14,
    alignItems: "center",
  },
  buttonText: { color: "#fff", fontWeight: "600" },
  input: {
    backgroundColor: "#243044",
    borderWidth: 1,
    borderColor: "#2d3a4f",
    borderRadius: 8,
    padding: 12,
    color: "#e8edf4",
    marginBottom: 12,
  },
  label: { color: "#8b9cb3", marginBottom: 8 },
  hint: { color: "#8b9cb3", marginBottom: 12, lineHeight: 20 },
  scannerWrap: { borderRadius: 12, overflow: "hidden" },
  scanner: { height: 300 },
  cancelScan: {
    backgroundColor: "#243044",
    padding: 12,
    alignItems: "center",
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: "#243044",
    marginRight: 8,
    borderWidth: 1,
    borderColor: "#2d3a4f",
  },
  chipActive: { backgroundColor: "#3b82f6", borderColor: "#3b82f6" },
  chipText: { color: "#8b9cb3" },
  chipTextActive: { color: "#fff" },
  planCard: {
    backgroundColor: "#1a2332",
    borderRadius: 10,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#2d3a4f",
  },
  planName: { color: "#e8edf4", fontWeight: "600", marginBottom: 8 },
  planImageWrap: { position: "relative", height: 240 },
  planImage: { width: "100%", height: "100%", borderRadius: 6 },
  planMarker: {
    position: "absolute",
    backgroundColor: "#ef4444",
    borderRadius: 12,
    paddingHorizontal: 6,
    paddingVertical: 3,
    transform: [{ translateX: -20 }, { translateY: -12 }],
  },
  markerText: { color: "#fff", fontSize: 10, fontWeight: "700" },
});

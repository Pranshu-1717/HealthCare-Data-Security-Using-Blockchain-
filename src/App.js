import { Box, Card, CardContent, Container, Paper } from "@material-ui/core";
import { useEffect, useState } from "react";
import Web3 from "web3";
import style from "./App.module.css";
import {
  PATIENT_DATA_LIST_ADDRESS,
  PATIENT_DATA_LIST_ABI,
} from "./contracts/PatientData";
import {
  SAVE_DATA_LIST_ADDRESS,
  SAVE_DATA_LIST_ABI,
} from "./contracts/SaveData";
import Add from "./routes/Add";
import AddData from "./routes/AddData";
import AddMedicalData from "./routes/AddMedicalData";
import ShowData from "./routes/ShowData";
import CryptoJS from "crypto-js";
import sendToServerForSecondEncryption from "./server/sendToServerForSecondEncryption";

function App() {
  const [web3, setweb3] = useState();
  const [account, setAccount] = useState("");
  const [patientDataList, setPatientDataList] = useState([]);
  const [patientDataContract, setPatientDataContract] = useState([]);
  const [saveDataContract, setSaveDataContract] = useState([]);
  const [patientBioMedList, setPatientBioMedList] = useState([]);
  const [patientMedicalDataList, setPatientMedicalDataList] = useState([]);
  const [patientBio, setPatientBio] = useState({
    id: "PATDHCS000001",
    name: "Jeery",
    birthDate: "22 sep 2000",
    phoneNumber: "62386829",
    _address: "CUHK 5520",
  });
  const [patientMedicalData, setPatientMedicalData] = useState({
    medReportId: "MEDREP" + Math.ceil(Math.random() * 1000000000),
    weight: "80",
    height: "180",
    bloodGroup: "O",
    diseaseName: "Hyper Myopia",
    diseaseDescription:
      "caused by long exposure to harmful artificial blue light",
    diseaseStartedOn: "1 apr 2023",
  });

  useEffect(() => {
    const initWeb3 = async () => {
      try {
        let web3Instance;
        let accounts = [];
        
        // Check if MetaMask is available
        if (window.ethereum) {
          console.log('MetaMask detected');
          web3Instance = new Web3(window.ethereum);
          
          // Enable MetaMask
          try {
            await window.ethereum.enable();
            accounts = await web3Instance.eth.getAccounts();
          } catch (error) {
            console.log('User rejected MetaMask connection');
            // Fallback to read-only mode
            web3Instance = new Web3('http://localhost:7545');
            accounts = await web3Instance.eth.getAccounts();
          }
        } else {
          console.log('MetaMask not detected, using localhost');
          web3Instance = new Web3('http://localhost:7545');
          accounts = await web3Instance.eth.getAccounts();
        }
        
        if (accounts.length === 0) {
          throw new Error('No accounts found');
        }
        
        setweb3(web3Instance);
        setAccount(accounts[0]);
        console.log('Connected to account:', accounts[0]);
        
        // Initialize contracts
        const patientDataContractCopy = new web3Instance.eth.Contract(
          PATIENT_DATA_LIST_ABI,
          PATIENT_DATA_LIST_ADDRESS
        );
        const saveDataContractCopy = new web3Instance.eth.Contract(
          SAVE_DATA_LIST_ABI,
          SAVE_DATA_LIST_ADDRESS
        );
        
        setPatientDataContract(patientDataContractCopy);
        setSaveDataContract(saveDataContractCopy);
        
        // Test contract connection
        try {
          const totalReports = await saveDataContractCopy.methods.totalMedicalReports().call();
          console.log('Contract connection successful. Total reports:', totalReports);
          decryptEncryptedList(saveDataContractCopy);
        } catch (contractError) {
          console.error('Contract connection failed:', contractError);
        }
        
        // Listen for account changes (only for MetaMask)
        if (window.ethereum) {
          window.ethereum.on('accountsChanged', (newAccounts) => {
            if (newAccounts.length > 0) {
              setAccount(newAccounts[0]);
              console.log('Account changed to:', newAccounts[0]);
            }
          });
        }
        
      } catch (error) {
        console.error('Error initializing Web3:', error);
      }
    };
    
    initWeb3();
  }, []);

  const updateList = async (patientDataContract, acc) => {
    const senders = await patientDataContract.methods.senders(acc).call();
    // const medicalReports = await patientDataContract.methods.medicalReports(0).call()
    // let countMedicalReports = await patientDataContract.methods
    //   .countMedicalReports()
    //   .call()
    let countMedicalReports = senders.patientCount;

    console.log(countMedicalReports);

    let patientBioMedList = [];

    for (let i = 0; i < countMedicalReports; ++i) {
      console.log(await patientDataContract.methods.getPatientsList(i).call());
      let patientBio = await patientDataContract.methods
        .getPatientsList(i)
        .call();
      let patientMedicalReport = await patientDataContract.methods
        .medicalReports(parseInt(parseInt(patientBio[4])))
        .call();

      let patientBioMedObj = {
        name: patientBio[0],
        birthDate: patientBio[1],
        phoneNumber: patientBio[2],
        _address: patientBio[3],
        medicalReportNo: patientBio[4],
        senderId: patientMedicalReport.senderId,
        medReportId: patientMedicalReport.medReportId,
        weight: patientMedicalReport.weight,
        height: patientMedicalReport.height,
        bloodGroup: patientMedicalReport.bloodGroup,
        diseaseName: patientMedicalReport.diseaseName,
        diseaseDescription: patientMedicalReport.diseaseDescription,
        diseaseStartedOn: patientMedicalReport.diseaseStartedOn,
      };
      patientBioMedList.push(patientBioMedObj);
    }
    setPatientBioMedList(patientBioMedList);
    console.log(senders, patientBioMedList);
  };

  const decryptEncryptedList = async (saveDataContract) => {
    try {
      let patientBioMedList = [];

      const totalMedicalReports = await saveDataContract.methods
        .totalMedicalReports()
        .call();
      console.log('Total medical reports found:', totalMedicalReports);
      
      for (let i = 0; i < totalMedicalReports; ++i) {
        try {
          const {
            hashOfOriginalDataString,
            secondTimeEncryptedString,
            sender,
            medReportId,
          } = await saveDataContract.methods.data(i).call();
          
          let firstCiphertext =
            sendToServerForSecondEncryption.decryptSecondCipherText(
              secondTimeEncryptedString,
              sender,
              medReportId
            );
          let originalDataObject = JSON.parse(
            CryptoJS.AES.decrypt(
              firstCiphertext,
              hashOfOriginalDataString
            ).toString(CryptoJS.enc.Utf8)
          );
          console.log('Decrypted data:', originalDataObject);
          let rowData = {
            ...originalDataObject.patientBio,
            ...originalDataObject.patientMedicalData,
          };
          patientBioMedList.push(rowData);
        } catch (decryptError) {
          console.error(`Error decrypting record ${i}:`, decryptError);
        }
      }
      console.log('Final patient list:', patientBioMedList);
      setPatientBioMedList(patientBioMedList);
    } catch (error) {
      console.error('Error in decryptEncryptedList:', error);
      // Set empty list if there's an error
      setPatientBioMedList([]);
    }
  };

  // const addUpdatePatientBio = () => {
  //   patientDataContract.methods
  //     .addUpdatePatientBio(
  //       patientBio.name,
  //       patientBio.birthDate,
  //       patientBio.phoneNumber,
  //       patientBio._address,
  //     )
  //     .send({ from: account })
  //     .once('receipt', (receipt) => {
  //       console.log('saved')
  //       updateList(patientDataContract, account)
  //     })
  // }

  const addUpdatePatientMedicalData = () => {
    console.log(patientBio, patientMedicalData);
    // patientDataContract.methods
    //   .addMedicalReport(
    //     patientBio.id,
    //     patientBio.name,
    //     patientBio.birthDate,
    //     patientBio.phoneNumber,
    //     patientBio._address,
    //     patientMedicalData.medReportId,
    //     parseInt(patientMedicalData.weight),
    //     parseInt(patientMedicalData.height),
    //     patientMedicalData.bloodGroup,
    //     patientMedicalData.diseaseName,
    //     patientMedicalData.diseaseDescription,
    //     patientMedicalData.diseaseStartedOn,
    //   )
    //   .send({ from: account })
    //   .once('receipt', (receipt) => {
    //     console.log('saved', receipt)
    //     updateList(patientDataContract, account)
    //   })
    let JSONStringData = JSON.stringify({ patientBio, patientMedicalData });
    let hash = CryptoJS.SHA256(JSONStringData).toString(CryptoJS.enc.Hex);
    console.log(hash);
    let firstCiphertext = CryptoJS.AES.encrypt(JSONStringData, hash).toString();
    console.log(firstCiphertext);
    let secondCiphertext =
      sendToServerForSecondEncryption.encryptFirstCipherText(
        firstCiphertext,
        account,
        patientMedicalData.medReportId
      );
    console.log(secondCiphertext);
    saveDataContract.methods
      .saveData(secondCiphertext, hash, patientMedicalData.medReportId)
      .send({ from: account })
      .once("receipt", (receipt) => {
        console.log("saved", receipt);
        // updateList(patientDataContract, account)
        setPatientMedicalData({
          ...patientMedicalData,
          medReportId: "MEDREP" + Math.ceil(Math.random() * 1000000000),
        });
        decryptEncryptedList(saveDataContract);
      });
  };


  return (
    <Container maxWidth="md" className={style.container}>
      <Add
        patientBio={patientBio}
        setPatientBio={(obj) => setPatientBio(obj)}
        // addUpdatePatientBio={addUpdatePatientBio}
        patientMedicalData={patientMedicalData}
        setPatientMedicalData={(obj) => setPatientMedicalData(obj)}
        addUpdatePatientMedicalData={addUpdatePatientMedicalData}
      />
      <ShowData patientBioMedList={patientBioMedList} />
    </Container>
  );
}

export default App;
